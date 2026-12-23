import { render, screen } from "@testing-library/react-native";

import { PictureButton } from "../PictureButton";

// Three of these stand side by side on a shop's page. On a small phone set to large text "Remind" lost its
// last two letters to a second line.
it.each([
  ["Remind", 1, true],
  ["Take a photo", undefined, false],
])("%s takes %s line(s), shrunk to fit: %s", async (label, lines, shrinks) => {
  await render(<PictureButton icon="bell" label={label} onPress={() => undefined} />);
  const { numberOfLines, adjustsFontSizeToFit } = screen.getByText(label).props as { numberOfLines?: number; adjustsFontSizeToFit?: boolean };
  expect([numberOfLines, Boolean(adjustsFontSizeToFit)]).toEqual([lines, shrinks]);
});
