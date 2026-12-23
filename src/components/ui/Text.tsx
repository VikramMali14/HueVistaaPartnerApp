import type { ReactNode } from "react";
import { StyleSheet, Text as RNText, useWindowDimensions, type TextProps as RNTextProps, type TextStyle } from "react-native";

import { useTheme, type Palette, type TextVariant } from "@/theme";

import { growth } from "./text-size";
import { isRoomy, isTight } from "./use-roomy";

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

/**
 * What stays together on a line. The dot between two facts ends a line and never starts the next
 * ("Rajasthan · / 302021", not "Rajasthan / · 302021"), and a short last word doesn't stand alone
 * ("… देख सकते / हैं"): the word before it comes along. A label of two or three words is left to break
 * where it can, and so are two words too long to be sure of one line.
 */
function keepTogether(text: string): string {
  const dotted = text.replace(/ · /g, "\u00a0· ");
  const words = dotted.split(" ");
  const [before, last] = words.slice(-2);
  if (text.split(" ").length < 4 || !before || !last || last.length > 7) return dotted;
  // A place and its PIN code: "Chhattisgarh · 492001".
  if (before.length + last.length > (before.endsWith("·") ? 20 : 14)) return dotted;
  return `${words.slice(0, -1).join(" ")}\u00a0${last}`;
}

/**
 * What may break where there is very little room: a phone number between its groups ("+91 98765 /
 * 43210"). Kept whole it can be wider than its column, and is broken inside one ("98765 4321 / 0").
 */
function letGo(text: string): string {
  return text.replace(/(\d)\u00a0(?=\d)/g, "$1 ");
}

/** The style with its letters, its lines and the room between letters grown alike. */
function grown({ fontSize, lineHeight, letterSpacing, ...style }: TextStyle, times: number): TextStyle {
  const by = (size?: number) => (size === undefined ? undefined : size * times);
  return { ...style, fontSize: by(fontSize), lineHeight: by(lineHeight), letterSpacing: by(letterSpacing) };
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
  const { width, fontScale } = useWindowDimensions();
  const words = plainWords(children);
  // On a narrower screen, or with large text, words kept together could be wider than their column, and one
  // would be broken in the middle.
  const set = isRoomy(width, fontScale) ? keepTogether : isTight(width, fontScale) ? letGo : null;
  const { allowFontScaling = true, maxFontSizeMultiplier = maxScale[variant] } = rest;
  const look = StyleSheet.flatten<TextStyle>([type[variant], { color: ink }, align && { textAlign: align }, style]);
  const times = allowFontScaling ? growth(look.fontSize ?? 14, fontScale, maxFontSizeMultiplier ?? undefined) : null;
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      allowFontScaling={allowFontScaling && times === null}
      style={times === null ? look : grown(look, times)}
    >
      {words === null || set === null ? children : set(words)}
      {endsInHindi(children) ? "\u00a0" : null}
    </RNText>
  );
}
