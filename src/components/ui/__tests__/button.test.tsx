import { render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";

import { Button } from "../Button";

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

// "Save or change a place" ended in "…" on a phone set to the largest text.
it.each([
  [360, 1, 2],
  [320, 1, 2],
  [360, 1.3, 2],
  [320, 1.3, 3],
  [360, 2, 3],
])("on a screen %d wide, text at %d, a label may take %d lines", async (width, fontScale, lines) => {
  Dimensions.set({ window: { ...phone, width, fontScale } });
  await render(<Button label="Save or change a place" onPress={() => undefined} />);
  expect(screen.getByText("Save or change a place").props.numberOfLines).toBe(lines);
});
