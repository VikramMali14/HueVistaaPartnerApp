import type { TextStyle } from "react-native";

/**
 * Font family names as registered by useFonts() in app/_layout.tsx.
 *
 * Poppins, in both languages: it has Devanagari of its own, drawn with its Latin, so Hindi and
 * English are the same voice at the same weight — not one designed and the other the phone's
 * fallback. It is also the largest-looking of the faces that do, which counts for more here than
 * character: a painter reads this at arm's length, in the sun.
 */
export const fonts = {
  regular: "Poppins_400Regular",
  medium: "Poppins_500Medium",
  semibold: "Poppins_600SemiBold",
  bold: "Poppins_700Bold",
  /** Big figures: a balance, a voucher's worth. */
  heavy: "Poppins_800ExtraBold",
} as const;

export type TextVariant =
  | "figure"
  | "display"
  | "title1"
  | "title2"
  | "title3"
  | "lead"
  | "body"
  | "bodyStrong"
  | "painterBody"
  | "painterStrong"
  | "small"
  | "smallStrong"
  | "caption"
  | "label"
  | "fieldLabel"
  | "code";

/**
 * The type scale. Nothing is set in capitals: a painter who reads slowly has to spell capitals out
 * a letter at a time (the painter website dropped them for the same reason), and Devanagari has none.
 *
 * Poppins' own line is 1.4× its size. Set tighter, Android takes the difference off the top, and
 * words sit high in their buttons — so anything that sits in a box keeps 1.4× or more.
 *
 * Colour is applied by <Text>, not here, so the same scale serves both themes.
 */
export const typeScale: Record<TextVariant, TextStyle> = {
  figure: { fontFamily: fonts.heavy, fontSize: 46, lineHeight: 58, letterSpacing: -1 },
  display: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 41, letterSpacing: -0.6 },
  title1: { fontFamily: fonts.bold, fontSize: 25, lineHeight: 34, letterSpacing: -0.3 },
  title2: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 29, letterSpacing: -0.2 },
  title3: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26, letterSpacing: -0.1 },
  lead: { fontFamily: fonts.regular, fontSize: 16.5, lineHeight: 25 },
  body: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 23 },
  // The painter's screens: one hand, bright sun or a dim room.
  painterBody: { fontFamily: fonts.regular, fontSize: 16.5, lineHeight: 25 },
  painterStrong: { fontFamily: fonts.semibold, fontSize: 16.5, lineHeight: 25 },
  small: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  // The small line over a title or a figure.
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19 },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  // Voucher and board codes, read out over a phone.
  code: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 30, letterSpacing: 1.2, fontVariant: ["tabular-nums"] },
};

/**
 * The same scale for Hindi. Its vowel signs reach well above and below Latin letters and are cut
 * off at Latin line heights, so every role gets at least 1.5× its size. Tracking is dropped: it pulls
 * Devanagari's joined letters apart.
 */
export const hindiTypeScale: Record<TextVariant, TextStyle> = Object.fromEntries(
  Object.entries(typeScale).map(([role, style]) => {
    const size = style.fontSize ?? 16;
    return [role, { ...style, letterSpacing: role === "code" ? style.letterSpacing : 0, lineHeight: Math.max(style.lineHeight ?? 0, Math.round(size * 1.5)) }];
  }),
) as Record<TextVariant, TextStyle>;
