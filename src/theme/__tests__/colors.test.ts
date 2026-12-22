import { dark, light, type Palette } from "../colors";
import { darkHues, lightHues } from "../hues";

/** A colour as red, green and blue, with a see-through one laid over what is behind it. */
function rgb(colour: string, behind?: string): number[] {
  if (colour.startsWith("#")) return [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const [r, g, b, a] = colour.match(/[\d.]+/g)!.map(Number);
  const under = rgb(behind ?? "#ffffff");
  return [r!, g!, b!].map((c, i) => c * a! + under[i]! * (1 - a!));
}

function luminance(channels: number[]): number {
  const [r, g, b] = channels.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG contrast of `ink` on `ground` (itself laid on `behind`, when it is see-through). */
function contrast(ink: string, ground: string, behind?: string): number {
  const [a, b] = [luminance(rgb(ink)), luminance(rgb(ground, behind))].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

const AA = 4.5;

describe.each([
  ["light", light, lightHues],
  ["dark", dark, darkHues],
] as const)("%s: every pairing with words on it reads (WCAG AA)", (_name, p, hues) => {
  const words: (keyof Palette)[] = ["fg", "fgSoft", "fgMute", "accentText", "sunText", "warmText", "dangerText", "successText"];

  it.each(words)("%s on the page, a card and a quiet fill", (ink) => {
    for (const ground of [p.bg, p.surface, p.surfaceSoft]) expect(contrast(p[ink], ground)).toBeGreaterThanOrEqual(AA);
  });

  it("what sits on a filled button, a marigold one, and a message in colour", () => {
    expect(contrast(p.accentOn, p.accent)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.sunOn, p.sun)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.ivory, p.warmFill)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.ivory, p.success)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.ivory, p.whatsapp)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.dangerText, p.dangerWash, p.surface)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.successText, p.successWash, p.surface)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.sunText, p.sunWash, p.surface)).toBeGreaterThanOrEqual(AA);
    expect(contrast(p.accentText, p.accentWash, p.surface)).toBeGreaterThanOrEqual(AA);
  });


  it.each(Object.entries(hues))("%s: words on its wash, and white or ink on its fill", (_hue, h) => {
    expect(contrast(h.ink, h.wash, p.surface)).toBeGreaterThanOrEqual(AA);
    expect(contrast(h.ink, p.surface)).toBeGreaterThanOrEqual(AA);
    expect(contrast(h.on, h.solid)).toBeGreaterThanOrEqual(AA);
  });

  it.each(Object.entries(hues))("%s: words anywhere on the block at the head of its pages", (_hue, h) => {
    for (const ground of h.block) {
      expect(contrast(h.blockOn, ground)).toBeGreaterThanOrEqual(AA);
      expect(contrast(h.blockSoft, ground)).toBeGreaterThanOrEqual(AA);
    }
  });
});
