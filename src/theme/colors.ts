/**
 * The logo's blues, a painter's marigold, and one colour for each part of the app.
 * docs/design.md says why each value is what it is.
 *
 * - **Royal** (`accent`) is what you press: the logo's royal, lifted enough to read as a button in sun.
 * - **Marigold** (`sun`) is points and Scan, and nothing else, so a painter finds both without reading.
 * - **The hues** (`hues.ts`) give each part of the app its own colour, the same on its tile, its icon
 *   and its page: teal is the team, violet is estimates. Somebody who reads slowly goes by those.
 *
 * src/theme/__tests__/colors.test.ts holds every pairing that has words on it to WCAG AA.
 */
export interface Palette {
  /** The page. */
  bg: string;
  /** Behind the page: the camera's frame. */
  bgDeep: string;
  /** Cards, sheets, the tab bar. */
  surface: string;
  /** A quieter fill: inputs, unchosen choices, a pressed row. */
  surfaceSoft: string;
  fg: string;
  fgSoft: string;
  fgMute: string;
  /** Placeholders in inputs. */
  fgMuteDeep: string;
  /** Royal as a FILL: the main button, a chosen choice. */
  accent: string;
  /** What sits on royal. */
  accentOn: string;
  /** Royal AS TEXT: links, a chosen tab. Lifted on dark. */
  accentText: string;
  accentSoft: string;
  accentDeep: string;
  /** Royal, washed out: behind an icon or a chosen row. */
  accentWash: string;
  /** Marigold as a fill: points and Scan. */
  sun: string;
  /** Ink on marigold. Never white: marigold is a light surface. */
  sunOn: string;
  sunText: string;
  sunWash: string;
  /** WhatsApp's own green, deep enough for white words. */
  whatsapp: string;
  /** The logo's own colours, by the part of the artwork they fill (src/lib/brand-art.ts). */
  mark: string;
  markDeep: string;
  markEdge: string;
  markSilver: string;
  markWord: string;
  warmText: string;
  /** The destructive button. White text. */
  warmFill: string;
  danger: string;
  dangerText: string;
  dangerWash: string;
  success: string;
  successText: string;
  successWash: string;
  warningWash: string;
  /** What sits on a danger or success fill. */
  ivory: string;
  rule: string;
  ruleStrong: string;
  ruleAccent: string;
  /** A ticket's dotted line. Solid in both: Android draws a see-through border on one side without its dashes. */
  tear: string;
  /** Over the page while a sheet is up. */
  scrim: string;
  shadow: string;
}

export const light: Palette = {
  bg: "#f3f6fc",
  bgDeep: "#0a1030",
  surface: "#ffffff",
  surfaceSoft: "#edf1fa",
  fg: "#0b1437",
  fgSoft: "#3a4568",
  fgMute: "#586383",
  fgMuteDeep: "#586383",
  accent: "#1d3bd1",
  accentOn: "#ffffff",
  accentText: "#1d3bd1",
  accentSoft: "#5c78ff",
  accentDeep: "#1428a0",
  accentWash: "#e6ebff",
  sun: "#ffb81c",
  sunOn: "#0b1437",
  sunText: "#855000",
  sunWash: "#fff1cf",
  whatsapp: "#0f7f43",
  mark: "#0aa5f3",
  markDeep: "#1428a0",
  markEdge: "#0c1a6b",
  markSilver: "#bcc2cd",
  markWord: "#0c1a6b",
  warmText: "#924500",
  warmFill: "#c62b36",
  danger: "#c62b36",
  dangerText: "#b3202b",
  dangerWash: "#fde8e9",
  success: "#167a43",
  successText: "#126a39",
  successWash: "#dff5e7",
  warningWash: "#fff1cf",
  ivory: "#ffffff",
  rule: "#dfe5f2",
  ruleStrong: "#bcc7df",
  ruleAccent: "#c4cefa",
  tear: "#bcc7df",
  scrim: "rgba(11,20,55,.55)",
  shadow: "#0b1437",
};

export const dark: Palette = {
  bg: "#090f24",
  bgDeep: "#050918",
  surface: "#131b3a",
  surfaceSoft: "#1d274b",
  fg: "#eef1ff",
  fgSoft: "#c4cceb",
  fgMute: "#9ca7cb",
  fgMuteDeep: "#9ca7cb",
  accent: "#3f5af0",
  accentOn: "#ffffff",
  accentText: "#acbbff",
  accentSoft: "#7c92ff",
  accentDeep: "#2a45db",
  accentWash: "rgba(124,146,255,.18)",
  sun: "#ffb81c",
  sunOn: "#0b1437",
  sunText: "#ffcb57",
  sunWash: "rgba(255,184,28,.15)",
  whatsapp: "#0f7f43",
  mark: "#0aa5f3",
  // Lifted from the logo's royal, which all but goes out on a dark page (as the website's is).
  markDeep: "#5570f0",
  markEdge: "#3346b8",
  markSilver: "#bcc2cd",
  markWord: "#eef1ff",
  warmText: "#ffbf73",
  warmFill: "#cc3541",
  danger: "#cc3541",
  dangerText: "#ff9ca1",
  dangerWash: "rgba(255,120,128,.15)",
  success: "#1b8049",
  successText: "#74dd9e",
  successWash: "rgba(84,208,136,.16)",
  warningWash: "rgba(255,184,28,.15)",
  ivory: "#ffffff",
  rule: "rgba(200,212,255,.13)",
  ruleStrong: "rgba(200,212,255,.28)",
  ruleAccent: "rgba(124,146,255,.4)",
  tear: "#4a5478",
  scrim: "rgba(2,5,16,.66)",
  shadow: "#000000",
};
