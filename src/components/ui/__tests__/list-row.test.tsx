import { render, screen } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";

import { ListRow } from "../ListRow";
import { Pill } from "../Pill";
import { Text } from "../Text";

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

/** The box a text stands in. */
function boxAround(text: string) {
  let box = screen.getByText(text).parent;
  while (box && (box.type as unknown) !== "View") box = box.parent;
  return StyleSheet.flatten(box?.props.style as object) as { flexDirection?: string; maxWidth?: string };
}

/** The amount's own box: a line under the name, or a column beside it. */
async function amountBox(width: number, fontScale: number, tag = true) {
  Dimensions.set({ window: { ...phone, width, fontScale } });
  await render(
    <ListRow title="Anita Sharma" detail="Estimate no. 12" value="₹62,400" valueTone="default" tag={tag ? <Pill label="Waiting" tone="warning" /> : undefined} />,
  );
  return boxAround("₹62,400");
}

describe("a row with an amount and a state", () => {
  it.each([
    ["most phones", 360, 1],
    ["a large phone with somewhat larger text", 412, 1.15],
  ])("has them beside the name on %s", async (_, width, fontScale) => {
    expect((await amountBox(width, fontScale)).maxWidth).toBe("50%");
  });

  it.each([
    ["a small phone", 320, 1],
    ["a phone set to large text", 392, 1.3],
  ])("has them under the name on %s, so the name isn't broken into pieces", async (_, width, fontScale) => {
    expect((await amountBox(width, fontScale)).flexDirection).toBe("row");
  });

  it.each([
    ["a small phone", 320, 1],
    ["one set to large text", 360, 1.3],
  ])("keeps an amount alone beside the name on %s", async (_, width, fontScale) => {
    expect((await amountBox(width, fontScale, false)).maxWidth).toBe("50%");
  });

  it.each([
    ["a small phone set to large text", 320, 1.3],
    ["the largest text", 360, 2],
  ])("has whatever stands beside the name under it with %s", async (_, width, fontScale) => {
    expect((await amountBox(width, fontScale, false)).flexDirection).toBe("row");
    await render(<ListRow title="A finished board you scan first" tag={<Text>100</Text>} />);
    expect(boxAround("100").flexDirection).toBe("row");
  });

  it.each([
    ["beside the name on most phones", 360, "50%"],
    ["under it on a small one", 320, undefined],
  ])("has a longer line about the amount %s", async (_, width, maxWidth) => {
    Dimensions.set({ window: { ...phone, width, fontScale: 1 } });
    await render(<ListRow title="Raju Meena" value="₹800 advance to work off" valueTone="sun" />);
    expect(boxAround("₹800 advance to work off").maxWidth).toBe(maxWidth);
  });
});
