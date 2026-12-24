import { Platform } from "react-native";

/**
 * How large the phone's text size makes a text, on Android 14 and later.
 *
 * Android grows small letters there more than large ones, by the tables below: set to 1.3, 14 becomes
 * 18.8 and 30 stays 30. React Native puts the height of a line through the same tables, and a height
 * is a large number. So a line grew less than the letters in it, and the first one lost the marks
 * over them: "यहाँ" read "यहॉ". `Text` works both out here instead: the letters as the phone would have
 * them, and the line in proportion.
 *
 * The tables are Android's own (FontScaleConverterFactory), the same from 14 to 16.
 */
const SETTINGS = [1, 1.15, 1.3, 1.5, 1.8, 2];
const SIZES = [8, 10, 12, 14, 18, 20, 24, 30, 100];
const GROWN = [
  SIZES,
  [9.2, 11.5, 13.8, 16.4, 19.8, 21.8, 25.2, 30, 100],
  [10.4, 13, 15.6, 18.8, 21.6, 23.6, 26.4, 30, 100],
  [12, 15, 18, 22, 24, 26, 28, 30, 100],
  [14.4, 18, 21.6, 24.4, 27.6, 30.8, 32.8, 34.8, 100],
  [16, 20, 24, 26, 30, 34, 36, 38, 100],
];

/** What stands in `to` beside `at` in `from`; between two of them, as far along. */
function read(at: number, from: readonly number[], to: readonly number[]): number {
  const next = from.findIndex((entry) => entry >= at);
  const i = next < 0 ? from.length - 1 : Math.max(1, next);
  const [a = 0, b = 1] = from.slice(i - 1, i + 1);
  const [c = 0, d = 1] = to.slice(i - 1, i + 1);
  return c + ((d - c) * (at - a)) / (b - a);
}

/**
 * How many times its size a text is drawn, or null where that is the phone's to do: on other phones, at
 * the normal size and smaller, and past the last table. They grow letters and lines alike.
 */
export function growth(size: number, setting: number, most = Infinity): number | null {
  if (Platform.OS !== "android" || Platform.Version < 34 || setting <= 1 || setting > 2) return null;
  const inEach = GROWN.map((sizes) => read(size, SIZES, sizes));
  return Math.min(most, read(setting, SETTINGS, inEach) / size);
}
