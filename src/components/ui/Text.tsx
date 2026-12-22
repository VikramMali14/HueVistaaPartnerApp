import type { ReactNode } from "react";
import { Text as RNText, useWindowDimensions, type TextProps as RNTextProps } from "react-native";

import { useTheme, type Palette, type TextVariant } from "@/theme";

export type TextTone = "default" | "soft" | "mute" | "accent" | "sun" | "warm" | "danger" | "success" | "onAccent";

const toneColor: Record<TextTone, keyof Palette> = {
  default: "fg",
  soft: "fgSoft",
  mute: "fgMute",
  accent: "accentText",
  sun: "sunText",
  warm: "warmText",
  danger: "dangerText",
  success: "successText",
  onAccent: "accentOn",
};

/** Each role's colour when none is given: a small label over something is quieter than the thing. */
const defaultTone: Partial<Record<TextVariant, TextTone>> = {
  lead: "soft",
  fieldLabel: "default",
  label: "mute",
};

/** Small, dense text breaks layouts first; cap how far the phone's font setting can grow it. */
const maxScale: Partial<Record<TextVariant, number>> = { label: 1.4, caption: 1.4, code: 1.6, figure: 1.3, display: 1.4 };

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
  /** A colour of its own, for words on a coloured block: `hues.team.blockOn`. */
  color?: string;
  align?: "left" | "center" | "right";
}

/** Its last letter is a Hindi one (the full stop "।" has room of its own). */
const HINDI_END = /[\u0900-\u0963\u0970-\u097f]$/;

function endsInHindi(children: ReactNode): boolean {
  const last: unknown = Array.isArray(children) ? children[children.length - 1] : children;
  return typeof last === "string" && HINDI_END.test(last);
}

/** What is said, when all of it is plain words and numbers. */
function plainWords(children: ReactNode): string | null {
  const pieces: unknown[] = Array.isArray(children) ? children : [children];
  return pieces.every((piece) => typeof piece === "string" || typeof piece === "number") ? pieces.join("") : null;
}

/** The narrowest screen, in the text's own measure, with room to keep two words together. */
const ROOMY = 350;

/**
 * A short last word doesn't stand alone on a line ("… देख सकते / हैं"): the word before it comes along.
 * A label of two or three words is left to break where it can, and so are two words too long for that.
 */
function keepLastTwo(text: string): string {
  const words = text.split(" ");
  const [before, last] = words.slice(-2);
  if (words.length < 4 || !before || !last || last.length > 7 || before.length + last.length > 14) return text;
  return `${words.slice(0, -1).join(" ")}\u00a0${last}`;
}

/**
 * Every piece of text in the app. Picks the type role and a theme-aware colour.
 *
 * Poppins draws the end of many Hindi words past the word's own width, and Android cuts a text off
 * at that width: "नहीं" loses its dot and reads "नही". A no-break space after the last word makes the
 * room; nobody sees or hears it. (plugins/with-measured-text.js has the other half of this.)
 */
export function Text({ variant = "body", tone, color, align, style, children, ...rest }: TextProps) {
  const { colors, type } = useTheme();
  const ink = color ?? colors[toneColor[tone ?? defaultTone[variant] ?? "default"]];
  // On a narrower screen, or with large text, the two could be wider than their column, and one of them
  // would be broken in the middle.
  const { width, fontScale } = useWindowDimensions();
  const words = width / fontScale >= ROOMY ? plainWords(children) : null;
  return (
    <RNText
      maxFontSizeMultiplier={maxScale[variant]}
      {...rest}
      style={[type[variant], { color: ink }, align && { textAlign: align }, style]}
    >
      {words === null ? children : keepLastTwo(words)}
      {endsInHindi(children) ? "\u00a0" : null}
    </RNText>
  );
}
