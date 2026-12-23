import { render, screen } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";

import { PictureButton, PictureButtons } from "../PictureButton";

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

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

// "याद दिलाएँ" broke inside its second word in a third of a small phone's width.
it.each([
  [360, 1, 3, "column"],
  [320, 1, 3, "column"],
  [360, 1.3, 3, "column"],
  [320, 1.3, 3, "row"],
  [360, 2, 3, "row"],
  [320, 1.3, 2, "column"],
])("on a screen %d wide, text at %d, %d buttons are each a %s", async (width, fontScale, count, direction) => {
  Dimensions.set({ window: { ...phone, width, fontScale } });
  await render(
    <PictureButtons>
      <PictureButton icon="phone" label="कॉल करें" onPress={() => undefined} testID="call" />
      <PictureButton icon="bell" label="याद दिलाएँ" onPress={() => undefined} />
      {count > 2 ? <PictureButton icon="bill" label="क्लेम भेजें" onPress={() => undefined} /> : null}
    </PictureButtons>,
  );
  // A picture over its words, or beside them when each has the whole width.
  expect((StyleSheet.flatten(screen.getByTestId("call").props.style as object) as { flexDirection?: string }).flexDirection ?? "column").toBe(direction);
});
