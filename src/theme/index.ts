import { useColorScheme } from "react-native";

import { useLanguage } from "@/i18n/language";

import { dark, light, type Palette } from "./colors";
import { darkHues, lightHues, type Hue, type HueSet } from "./hues";
import { fonts, hindiTypeScale, typeScale } from "./typography";

export { dark, light, darkHues, lightHues, fonts, typeScale };
export type { Hue, HueSet, Palette };
export type { TextVariant } from "./typography";

/** Spacing scale in dp. Screen gutter is `space.gutter`. */
export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 56,
  gutter: 20,
} as const;

/** Radius is chosen by what the element IS, not by how round it should look. */
export const radius = {
  /** a tag, a code pill */
  xs: 8,
  /** an input, a small button, an icon's tile */
  sm: 14,
  /** a card, a panel — the default */
  md: 20,
  /** the blue block's foot, a sheet's top corners */
  lg: 28,
  pill: 999,
} as const;

/** Durations and easing from the website (--dur-fast / --dur / --dur-slow, --ease, --ease-out). */
export const motion = {
  /** cubic-bezier(.2,.7,.2,1) — every state change */
  easing: [0.2, 0.7, 0.2, 1] as const,
  /** cubic-bezier(.16,1,.3,1) — things arriving */
  easingOut: [0.16, 1, 0.3, 1] as const,
  /** a state change: a press, a colour swap */
  fast: 140,
  /** an element: a sheet opening, a chevron turning */
  normal: 240,
  /** an entrance: something arriving on the screen */
  slow: 420,
} as const;

/** 1dp — not StyleSheet.hairlineWidth, which all but vanishes on a cheap screen in the sun. */
export const hairline = 1;

/** A card's lift off the page: soft, and the same everywhere. */
export const lift = {
  card: "0px 1px 2px rgba(11,20,55,.05), 0px 6px 18px rgba(11,20,55,.07)",
  raised: "0px 2px 6px rgba(11,20,55,.12), 0px 12px 28px rgba(11,20,55,.18)",
} as const;

/** Minimum touch target, whatever the visible size. */
export const minTouch = 48;

/** How far the painter's round Scan button stands up out of the bottom bar, over the foot of the page. */
export const scanRise = 24;

export interface Theme {
  scheme: "light" | "dark";
  colors: Palette;
  hues: Record<Hue, HueSet>;
  space: typeof space;
  radius: typeof radius;
  type: typeof typeScale;
}

/**
 * The app follows the phone's light/dark setting. Light is the default when the phone does not
 * say: it is the one that reads in the sun, on a site.
 *
 * It also follows the language: every component that draws with the theme draws again when the
 * language changes — with Hindi's taller lines, and its words, which are read as it draws. So a
 * change of language redraws the screen in place, and nobody is moved off the screen they were on.
 */
export function useTheme(): Theme {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const language = useLanguage();
  return {
    scheme,
    colors: scheme === "light" ? light : dark,
    hues: scheme === "light" ? lightHues : darkHues,
    space,
    radius,
    type: language === "hi" ? hindiTypeScale : typeScale,
  };
}
