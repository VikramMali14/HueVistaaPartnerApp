import { render, screen, within } from "@testing-library/react-native";
import { Dimensions } from "react-native";

import { PlacesCard } from "../PlacesCard";

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

const godown = { id: "p1", name: "Godown", radiusMetres: 100, kind: "PLACE" as const };

// With the largest text "दुकान या गोदाम" stood one letter to a line: the distance beside it took the width.
it.each([
  [360, 1, false],
  [360, 1.3, false],
  [320, 1.3, true],
  [360, 2, true],
])("on a screen %d wide, text at %d, the distance stands under the place's name: %s", async (width, fontScale, under) => {
  Dimensions.set({ window: { ...phone, width, fontScale } });
  await render(<PlacesCard places={[godown]} features={["PLACE_KINDS"]} />);
  const details = screen.getByTestId("place-p1-details");
  expect(within(details).queryByText(/within 100 m/) !== null || /within 100 m/.test(String(details.props.children))).toBe(under);
  // Said once, wherever it stands.
  expect(screen.getAllByText(/within 100 m/)).toHaveLength(1);
});
