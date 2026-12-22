import { render, screen } from "@testing-library/react-native";

import { Banner } from "../Banner";

// The icon font is in: until it is, an icon draws nothing.
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), isLoaded: () => true }));

/** An icon is a letter of an icon font: a screen reader would stop at it with nothing to say. */
it("a screen reader hears the words, and passes over the picture beside them", async () => {
  const picture = /[\u{F0000}-\u{10FFFF}]/u;
  await render(<Banner tone="warning" message="Your phone closed the app before the photo came." />);
  expect(screen.getByText(picture, { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByText(picture)).toBeNull();
  expect(screen.getByText("Your phone closed the app before the photo came.")).toBeTruthy();
});
