import { render, screen } from "@testing-library/react-native";

import { Text } from "../Text";

const SPACE = "\u00a0";
const words = () => {
  const { children } = screen.getByTestId("words").props as { children: unknown };
  return [children].flat(3).filter((c) => c !== null).join("");
};

describe("a text that ends in Hindi", () => {
  it.each(["नहीं", "बोर्ड स्कैन करें", "हिन्दी"])("%s has room for its last letter", async (text) => {
    await render(<Text testID="words">{text}</Text>);
    expect(words()).toBe(text + SPACE);
    // Nobody reads it: the words are found and heard as they are.
    expect(screen.getByText(text)).toBeTruthy();
  });

  it("has it after the last of several pieces", async () => {
    await render(
      <Text testID="words">
        {500} {"पॉइंट्स"}
      </Text>,
    );
    expect(words()).toBe(`500 पॉइंट्स${SPACE}`);
  });

  it.each(["Scan a board", "₹500", "बोर्ड एक बार पॉइंट्स देता है।", "302021", ""])("%s needs none", async (text) => {
    await render(<Text testID="words">{text}</Text>);
    expect(words()).toBe(text);
  });
});
