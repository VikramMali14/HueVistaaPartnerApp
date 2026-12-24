import { render, screen } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";

import { BigChoice } from "../BigChoice";

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

async function letters(label: string, width: number, fontScale: number) {
  Dimensions.set({ window: { ...phone, width, fontScale } });
  await render(<BigChoice icon="check" tone="success" label={label} onPress={() => undefined} />);
  return (StyleSheet.flatten(screen.getByText(label).props.style as object) as { fontSize: number }).fontSize;
}

// Three of these stand side by side. "Accepted" needs all of a third of a small screen, and lost its
// last letter to a second line there.
it.each([
  ["Accepted", 320, 1, 12],
  ["Accepted", 360, 1.3, 12],
  ["Accepted", 360, 1, 13.5],
  ["Waiting", 320, 1, 13.5],
  ["मंज़ूर", 320, 1, 13.5],
])("%s on a screen %d wide, text at %d: %d", async (label, width, fontScale, size) => {
  expect(await letters(label, width, fontScale)).toBe(size);
});

// The largest text on a small phone: a word shrinks to its line, and is never broken into two.
it.each([
  ["Accepted", 1, true],
  ["हाज़िर", 1, true],
  ["Didn't arrive", 2, false],
  ["Send a claim", 2, false],
])("%s takes %d line(s), shrunk to fit: %s", async (label, lines, shrinks) => {
  await render(<BigChoice icon="check" tone="success" label={label} onPress={() => undefined} />);
  const { numberOfLines, adjustsFontSizeToFit } = screen.getByText(label).props as { numberOfLines: number; adjustsFontSizeToFit?: boolean };
  expect([numberOfLines, Boolean(adjustsFontSizeToFit)]).toEqual([lines, shrinks]);
});
