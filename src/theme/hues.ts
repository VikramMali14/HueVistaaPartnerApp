/**
 * One colour for each part of the app, the same everywhere it turns up: its tile on Home, the block
 * at the top of its page, the icon beside a line about it.
 *
 * `solid` is the fill an icon sits on, in `on`. `wash` is the same colour let down with white (or
 * with the dark page), behind words in `ink`. `block` is the head of its pages, from the dark corner
 * to the light one, with `blockOn` for the words on it, `blockSoft` for the quieter ones, and
 * `blockGlass` for a see-through panel.
 */
export interface HueSet {
  solid: string;
  on: string;
  wash: string;
  ink: string;
  block: readonly [string, string, string];
  blockOn: string;
  blockSoft: string;
  blockGlass: string;
}

export type Hue = "points" | "rewards" | "customers" | "team" | "estimates" | "sites" | "shops" | "plain";

const GLASS = "rgba(255,255,255,.14)";

/** The heads of the pages are the same in light and dark: they are deep enough to sit on either. */
const blocks: Record<Hue, Pick<HueSet, "block" | "blockOn" | "blockSoft" | "blockGlass">> = {
  points: { block: ["#0c1a6b", "#1a33bf", "#1f4fdc"], blockOn: "#ffffff", blockSoft: "#d3dcff", blockGlass: GLASS },
  // Marigold is a light surface: ink on it, never white.
  rewards: { block: ["#ffcf5c", "#ffb81c", "#ffa21a"], blockOn: "#0b1437", blockSoft: "#3b2c07", blockGlass: "rgba(11,20,55,.09)" },
  customers: { block: ["#0a4627", "#10663a", "#157a41"], blockOn: "#ffffff", blockSoft: "#d3f3df", blockGlass: GLASS },
  team: { block: ["#06443f", "#08635a", "#0a7569"], blockOn: "#ffffff", blockSoft: "#cbf2ec", blockGlass: GLASS },
  estimates: { block: ["#3a1d9c", "#562bcb", "#6b3fe0"], blockOn: "#ffffff", blockSoft: "#e6deff", blockGlass: GLASS },
  sites: { block: ["#752802", "#9c3803", "#b84405"], blockOn: "#ffffff", blockSoft: "#ffe6d8", blockGlass: GLASS },
  shops: { block: ["#7d103e", "#a81a54", "#c02261"], blockOn: "#ffffff", blockSoft: "#ffdfea", blockGlass: GLASS },
  plain: { block: ["#0b1437", "#1c2a5e", "#2d3f86"], blockOn: "#ffffff", blockSoft: "#d3dcff", blockGlass: GLASS },
};

export const lightHues: Record<Hue, HueSet> = {
  points: { solid: "#1d3bd1", on: "#ffffff", wash: "#e6ebff", ink: "#1d3bd1", ...blocks.points },
  rewards: { solid: "#ffb81c", on: "#0b1437", wash: "#fff1cf", ink: "#855000", ...blocks.rewards },
  customers: { solid: "#157f42", on: "#ffffff", wash: "#dff5e7", ink: "#126a39", ...blocks.customers },
  team: { solid: "#0a7f72", on: "#ffffff", wash: "#d9f4f0", ink: "#08665b", ...blocks.team },
  estimates: { solid: "#7143e8", on: "#ffffff", wash: "#eee7ff", ink: "#5a2ecb", ...blocks.estimates },
  sites: { solid: "#c74a06", on: "#ffffff", wash: "#ffe9dc", ink: "#a03c05", ...blocks.sites },
  shops: { solid: "#d42a70", on: "#ffffff", wash: "#ffe4ee", ink: "#a81a55", ...blocks.shops },
  plain: { solid: "#586383", on: "#ffffff", wash: "#e8edf7", ink: "#3a4568", ...blocks.plain },
};

export const darkHues: Record<Hue, HueSet> = {
  points: { solid: "#3f5af0", on: "#ffffff", wash: "rgba(124,146,255,.18)", ink: "#acbbff", ...blocks.points },
  rewards: { solid: "#ffb81c", on: "#0b1437", wash: "rgba(255,184,28,.15)", ink: "#ffcb57", ...blocks.rewards },
  customers: { solid: "#157f42", on: "#ffffff", wash: "rgba(84,208,136,.16)", ink: "#74dd9e", ...blocks.customers },
  team: { solid: "#0a7f72", on: "#ffffff", wash: "rgba(56,205,186,.16)", ink: "#63dccb", ...blocks.team },
  estimates: { solid: "#7143e8", on: "#ffffff", wash: "rgba(160,128,255,.2)", ink: "#c7b3ff", ...blocks.estimates },
  sites: { solid: "#c74a06", on: "#ffffff", wash: "rgba(255,140,80,.17)", ink: "#ffb48a", ...blocks.sites },
  shops: { solid: "#d42a70", on: "#ffffff", wash: "rgba(255,110,165,.17)", ink: "#ffa6c8", ...blocks.shops },
  plain: { solid: "#586383", on: "#ffffff", wash: "rgba(200,212,255,.12)", ink: "#c4cceb", ...blocks.plain },
};
