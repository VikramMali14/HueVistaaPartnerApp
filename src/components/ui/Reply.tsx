import { createContext, useCallback, useContext, useEffect, useRef, type RefObject } from "react";
import { TextInput, View, type HostInstance, type ScrollView, type ViewProps } from "react-native";

import { useReducedMotion } from "./use-reduced-motion";

/** What came up: the whole of it, and where the part that has to be seen starts (a field's box, under its label). */
interface Answer {
  whole: RefObject<View | null>;
  least: RefObject<View | null>;
}

/** Brings an answer into view, and gives back how to forget it. */
type Bring = (answer: Answer) => () => void;

/**
 * Round what a page scrolls. A field's error or a refusal can come up under the button or the keyboard, or
 * far above a button pinned to the bottom, and then the button seems to have done nothing: the page brings
 * it into view.
 */
export const ReplyPage = createContext<Bring | null>(null);

/** Room left round what is brought into view. */
const AIR = 12;

/**
 * How long the page has to hold still first. A form gives up its picture for its fields as the keyboard
 * comes, and Android scrolls before it has laid out what is new.
 */
const STILL = 120;

/**
 * For a page that scrolls: `bring` for its ReplyPage, and the rest for its ScrollView. `top` and `bottom`
 * are how much of the ScrollView lies under the phone's own bars, or the app's.
 *
 * As long as the answer is there, the page looks again whenever its layout changes: the keyboard goes and
 * the picture comes back. Once it has been moved by hand it stays where it was put. So it does once another
 * field is typed in that the answer would push out of view: opening the keyboard changes the layout too.
 */
export function useReplies(page: RefObject<ScrollView | null>, { top = 0, bottom = 0 }: { top?: number; bottom?: number } = {}) {
  const reduced = useReducedMotion();
  const now = useRef({ top, bottom, reduced });
  useEffect(() => {
    now.current = { top, bottom, reduced };
  }, [top, bottom, reduced]);

  const answer = useRef<Answer | null>(null);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** An answer came and hasn't been looked for yet. Two fields refused at once: the page goes to the first. */
  const taken = useRef(false);
  useEffect(() => () => clearTimeout(waiting.current), []);

  const forget = useCallback(() => {
    answer.current = null;
    taken.current = false;
  }, []);

  const look = useCallback(() => {
    clearTimeout(waiting.current);
    if (!answer.current) return;
    waiting.current = setTimeout(() => {
      const shown = answer.current;
      // The first look answers the press. After it, what is being typed comes first. (A browser can't say what that is.)
      const typedIn = taken.current ? null : TextInput.State.currentlyFocusedInput?.();
      taken.current = false;
      if (!shown) return;
      void placeFor(page.current, shown, typedIn, now.current).then((place) => {
        if (!place || answer.current !== shown) return;
        if (place.hides) forget();
        else page.current?.scrollTo({ y: place.y, animated: !now.current.reduced });
      });
    }, STILL);
  }, [page, forget]);

  const bring = useCallback<Bring>(
    (next) => {
      if (!taken.current) answer.current = next;
      taken.current = true;
      look();
      return () => {
        if (answer.current === next) forget();
      };
    },
    [look, forget],
  );

  return { bring, look, forget };
}

/**
 * For what comes up in answer: put `whole` on all of it and, where that has a label over it, `least` on
 * what has to be seen. `said` is what it says: nothing yet, or something new.
 */
export function useReply(said: unknown) {
  const bring = useContext(ReplyPage);
  const whole = useRef<View>(null);
  const least = useRef<View>(null);
  useEffect(() => {
    if (said && bring) return bring({ whole, least });
  }, [said, bring]);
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

/** React Native's own types leave this one out. */
const contentOf = (page: ScrollView | null) => (page as { getInnerViewRef?: () => HostInstance | null } | null)?.getInnerViewRef?.();

/**
 * How far down to scroll the page for the answer to be in view, and whether that hides the field typed in.
 * Null when the answer is in view already.
 */
async function placeFor(
  page: ScrollView | null,
  { whole, least }: Answer,
  typedIn: HostInstance | null | undefined,
  { top, bottom }: { top: number; bottom: number },
): Promise<{ y: number; hides: boolean } | null> {
  const [room, content, all, part, field] = await Promise.all(
    [page?.getNativeScrollRef(), contentOf(page), whole.current, least.current ?? whole.current, typedIn].map(placeOf),
  );
  if (!room || !content || !all || !part || room.foot <= room.top) return null;
  const from = room.top + top;
  const to = room.foot - bottom;
  if (part.top >= from && all.foot <= to) return null;
  const fits = all.foot - all.top + 2 * AIR <= to - from;
  // Up to where it starts; or down until its foot shows, though never past where it starts.
  const starts = part.top - AIR - from;
  const by = all.foot > to ? Math.min(all.foot + AIR - to, starts) : fits ? all.top - AIR - from : starts;
  return {
    y: Math.max(Math.round(room.top - content.top + by), 0),
    hides: Boolean(field && (field.top - by < from || field.foot - by > to)),
  };
}
