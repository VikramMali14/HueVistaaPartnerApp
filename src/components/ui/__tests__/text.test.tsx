import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Dimensions } from "react-native";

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

  it.each(["Scan a board", "₹500", "पॉइंट्स मिलते हैं।", "302021", ""])("%s needs none", async (text) => {
    await render(<Text testID="words">{text}</Text>);
    expect(words()).toBe(text);
  });
});

describe("what stays together on a line", () => {
  const drawn = async (children: ReactNode) => {
    const { unmount } = await render(<Text testID="words">{children}</Text>);
    const said = words();
    unmount();
    return said.replace(new RegExp(`${SPACE}$`), "");
  };

  it.each([
    ["ग्राहक आपको देख सकते हैं", `ग्राहक आपको देख सकते${SPACE}हैं`],
    ["शुरुआत से अब तक 3,400 पॉइंट्स कमाए", `शुरुआत से अब तक 3,400 पॉइंट्स${SPACE}कमाए`],
    ["You have already claimed this", `You have already claimed${SPACE}this`],
  ])("%s: takes the word before it along", async (text, kept) => {
    expect(await drawn(text)).toBe(kept);
    // Read out and found as it was.
    await render(<Text>{text}</Text>);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it("does so in a text put together from pieces", async () => {
    expect(await drawn([3, " ", "और रिव्यू की जाँच बाक़ी है"])).toBe(`3 और रिव्यू की जाँच बाक़ी${SPACE}है`);
  });

  it.each([
    // A label breaks where it can.
    "कोड टाइप करें",
    // Too long to be kept together: on a narrow line they would break in the middle of a word.
    "Paint a whole Collaboration board",
    "Ask one of our certified professionals",
    "",
  ])("%s: is left as it is", async (text) => {
    expect(await drawn(text)).toBe(text);
  });

  it.each([
    ["a narrow phone", 320, 1],
    ["large text", 392, 1.3],
  ])("is left as it is on %s, where there may be no room for two", async (_, width, fontScale) => {
    const before = Dimensions.get("window");
    Dimensions.set({ window: { ...before, width, fontScale } });
    expect(await drawn("ग्राहक आपको देख सकते हैं")).toBe("ग्राहक आपको देख सकते हैं");
    Dimensions.set({ window: before });
    expect(await drawn("ग्राहक आपको देख सकते हैं")).toBe(`ग्राहक आपको देख सकते${SPACE}हैं`);
  });

  // Two facts with a dot between them.
  it.each([
    // A PIN code stays beside its state…
    ["Vaishali Nagar, Jaipur, Rajasthan · 302021", `Vaishali Nagar, Jaipur, Rajasthan${SPACE}·${SPACE}302021`],
    // …unless the two are too long to be sure of one line. The dot still doesn't start the next.
    ["Kochi, Thiruvananthapuram · 695001", `Kochi, Thiruvananthapuram${SPACE}· 695001`],
    ["4.7 · 23 reviews", `4.7${SPACE}· 23${SPACE}reviews`],
    ["Walls 954 sq ft · ceiling 210 sq ft", `Walls 954 sq ft${SPACE}· ceiling 210 sq${SPACE}ft`],
    // A short label too.
    ["Approve · ₹450", `Approve${SPACE}· ₹450`],
  ])("%s: no line starts with the dot", async (text, kept) => {
    expect(await drawn(text)).toBe(kept);
    await render(<Text>{text}</Text>);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it("leaves a text with another one inside it alone", async () => {
    await render(
      <Text testID="words">
        One two three four <Text testID="inside">so be it</Text>
      </Text>,
    );
    expect(screen.getByTestId("inside")).toHaveTextContent("so be it");
    expect(screen.getByTestId("words")).toHaveTextContent("One two three four so be it");
  });
});
