import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type RefObject } from "react";
import { Keyboard, View, type HostInstance, type ScrollView, type ViewProps } from "react-native";

import { useReducedMotion } from "./use-reduced-motion";

/** Something on a page: the whole of it, and where the part that has to be seen starts (a field's box, under its label). */
interface Part {
  whole: RefObject<View | null>;
  least: RefObject<View | null>;
}

/** What a page that scrolls does for what is on it. Both give back how to let go of it. */
interface Page {
  /** Brings into view what came up in answer to a press. */
  bring: (answer: Part) => () => void;
  /** Keeps in view the field that is typed in. */
  follow: (field: Part) => () => void;
}

/**
 * Round what a page scrolls. A field's error or a refusal can come up under the button or the keyboard, or
 * far above a button pinned to the bottom, and then the button seems to have done nothing: the page brings
 * it into view.
 */
export const ReplyPage = createContext<Page | null>(null);

/** Room left round what is brought into view. */
const AIR = 12;

/** Android scrolls until what is typed can be seen, which leaves out the edge of the box round it. */
const EDGE = 4;

/**
 * How long the page has to hold still first. A form gives up its picture for its fields as the keyboard
 * comes, and Android scrolls before it has laid out what is new.
 */
const STILL = 120;

/**
 * For a page that scrolls: `parts` for its ReplyPage, and the rest for its ScrollView. `top` and `bottom`
 * are how much of the ScrollView lies under the phone's own bars, or the app's.
 *
 * As long as an answer is there, the page looks again whenever its layout changes: the keyboard goes and
 * the picture comes back. Once it has been moved by hand it stays where it was put.
 *
 * A field tapped after the answer comes before it. Opening its keyboard changes the layout too, and what
 * the form gives up over the field moves it: the page brings it back, and lets go of the answer if that
 * no longer fits.
 */
export function useReplies(page: RefObject<ScrollView | null>, { top = 0, bottom = 0 }: { top?: number; bottom?: number } = {}) {
  const reduced = useReducedMotion();
  const now = useRef({ top, bottom, reduced });
  useEffect(() => {
    now.current = { top, bottom, reduced };
  }, [top, bottom, reduced]);

  const answer = useRef<Part | null>(null);
  const field = useRef<Part | null>(null);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** An answer came and hasn't been looked for yet. Two fields refused at once: the page goes to the first. */
  const taken = useRef(false);
  /** The field was tapped, or got its keyboard back, after the last answer and the last move by hand. */
  const tapped = useRef(false);
  useEffect(() => () => clearTimeout(waiting.current), []);
  useEffect(() => {
    // A field that had the focus all along says nothing when it is tapped again: only its keyboard comes.
    const came = Keyboard.addListener("keyboardDidShow", () => {
      tapped.current = true;
    });
    const went = Keyboard.addListener("keyboardDidHide", () => {
      tapped.current = false;
    });
    return () => {
      came.remove();
      went.remove();
    };
  }, []);

  const forget = useCallback(() => {
    answer.current = null;
    taken.current = false;
  }, []);

  const letGo = useCallback(() => {
    forget();
    tapped.current = false;
  }, [forget]);

  const look = useCallback(() => {
    clearTimeout(waiting.current);
    if (!answer.current && !field.current) return;
    waiting.current = setTimeout(() => {
      const shown = answer.current;
      // The first look answers the press. After it, what is being typed comes first.
      const typedIn = taken.current ? null : field.current;
      const kept = typedIn !== null && tapped.current;
      taken.current = false;
      if (!shown && !kept) return;
      const on = page.current;
      void Promise.all([placeOf(on?.getNativeScrollRef()), placeOf(contentOf(on)), placesOf(shown), placesOf(typedIn)]).then(([room, content, said, typed]) => {
        if (!room || !content || room.foot <= room.top) return;
        const from = room.top + now.current.top;
        const to = room.foot - now.current.bottom;
        const go = (by: number) => on?.scrollTo({ y: Math.max(Math.round(room.top - content.top + by), 0), animated: !now.current.reduced });

        if (kept && typed) {
          // Its label and its box; what stands under the box is a hint, or an answer, which comes by itself.
          // Nothing of the app's own lies over the foot of the page while there is a keyboard under it.
          const by = wayTo({ whole: { top: typed.whole.top, foot: typed.least.foot }, least: typed.least }, from, room.foot, EDGE);
          if (by !== 0) {
            // A box taller than all there is to see of the page stays where Android put it: at what is typed.
            if (typed.least.foot - typed.least.top <= room.foot - from) go(by);
            forget();
            return;
          }
        }
        if (!said || answer.current !== shown) return;
        const by = wayTo(said, from, to);
        if (by === 0) return;
        if (typed && (typed.least.top - by < from || typed.least.foot - by > to)) forget();
        else go(by);
      });
    }, STILL);
  }, [page, forget]);

  const bring = useCallback(
    (next: Part) => {
      if (!taken.current) answer.current = next;
      taken.current = true;
      tapped.current = false;
      look();
      return () => {
        if (answer.current === next) forget();
      };
    },
    [look, forget],
  );

  const follow = useCallback((next: Part) => {
    field.current = next;
    tapped.current = true;
    return () => {
      if (field.current === next) field.current = null;
    };
  }, []);

  const parts = useMemo<Page>(() => ({ bring, follow }), [bring, follow]);
  return { parts, look, letGo };
}

/**
 * For what comes up in answer: put `whole` on all of it and, where that has a label over it, `least` on
 * what has to be seen. `said` is what it says: nothing yet, or something new. A field says as well whether
 * it is the one being typed in.
 */
export function useReply(said: unknown, typedIn = false) {
  const page = useContext(ReplyPage);
  const whole = useRef<View>(null);
  const least = useRef<View>(null);
  useEffect(() => {
    if (said && page) return page.bring({ whole, least });
  }, [said, page]);
  useEffect(() => {
    if (typedIn && page) return page.follow({ whole, least });
  }, [typedIn, page]);
  return { whole, least };
}

/** Anything else that comes up in answer, a button most often. A Banner and a field's error do this by themselves. */
export function Reply({ said, ...rest }: ViewProps & { said: unknown }) {
  const { whole } = useReply(said);
  return <View ref={whole} {...rest} />;
}

interface Place {
  top: number;
  foot: number;
}

const placeOf = (view: HostInstance | View | null | undefined) =>
  new Promise<Place | null>((found) => {
    if (view) view.measureInWindow((x, y, width, height) => found({ top: y, foot: y + height }));
    else found(null);
  });

/** Where a Part stands on the screen. */
interface Places {
  whole: Place;
  least: Place;
}

async function placesOf(part: Part | null): Promise<Places | null> {
  const [whole, least] = await Promise.all([placeOf(part?.whole.current), placeOf(part?.least.current ?? part?.whole.current)]);
  return whole && least ? { whole, least } : null;
}

/** React Native's own types leave this one out. */
const contentOf = (page: ScrollView | null) => (page as { getInnerViewRef?: () => HostInstance | null } | null)?.getInnerViewRef?.();

/**
 * How far the page has to scroll to show it: all of it, or from where it has to start when there is no room
 * for more. Nothing when it can be seen already, give or take an `edge`.
 */
function wayTo({ whole, least }: Places, from: number, to: number, edge = 0): number {
  const start = whole.foot - whole.top + 2 * AIR <= to - from ? whole.top : least.top;
  if (start >= from - edge && whole.foot <= to + edge) return 0;
  const up = start - AIR - from;
  return whole.foot > to ? Math.min(whole.foot + AIR - to, up) : up;
}
