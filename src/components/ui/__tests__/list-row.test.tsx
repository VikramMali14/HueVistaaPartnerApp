import { render, screen } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";

import { ListRow } from "../ListRow";
import { Pill } from "../Pill";

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

/** The amount's own box: a line under the name, or a column beside it. */
async function amountBox(width: number, fontScale: number, tag = true) {
  Dimensions.set({ window: { ...phone, width, fontScale } });
  await render(
    <ListRow title="Anita Sharma" detail="Estimate no. 12" value="₹62,400" valueTone="default" tag={tag ? <Pill label="Waiting" tone="warning" /> : undefined} />,
  );
  let box = screen.getByText("₹62,400").parent;
  while (box && (box.type as unknown) !== "View") box = box.parent;
  return StyleSheet.flatten(box?.props.style as object) as { flexDirection?: string; maxWidth?: string };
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

  it("keeps an amount alone beside the name on any phone", async () => {
    expect((await amountBox(320, 1, false)).maxWidth).toBe("50%");
  });
});
