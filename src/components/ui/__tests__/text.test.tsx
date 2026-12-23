import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Dimensions, Platform, StyleSheet, type TextStyle } from "react-native";

import { displayPhone } from "@/lib/validation";
import { typeScale, type TextVariant } from "@/theme";

import { Text, type TextProps } from "../Text";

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

  it.each([
    ["on most phones", 360, 1, SPACE],
    ["with large text", 360, 1.3, SPACE],
    // It can be wider than its column there, and would be broken inside a group: "98765 4321 / 0".
    ["not with the largest, where it may break between two groups", 360, 2, " "],
  ])("a phone number: %s", async (_, width, fontScale, space) => {
    const before = Dimensions.get("window");
    Dimensions.set({ window: { ...before, width, fontScale } });
    expect(await drawn(displayPhone("+919876543210"))).toBe(["+91", "98765", "43210"].join(space));
    Dimensions.set({ window: before });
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

describe("the phone's larger text sizes", () => {
  const window = Dimensions.get("window");
  afterEach(() => {
    jest.restoreAllMocks();
    Dimensions.set({ window });
  });

  async function drawn(os: "android" | "ios", version: number, fontScale: number, props: TextProps = {}) {
    jest.replaceProperty(Platform, "OS", os);
    jest.spyOn(Platform, "Version", "get").mockReturnValue(version);
    Dimensions.set({ window: { ...window, fontScale } });
    const { unmount } = await render(<Text {...props} testID="words">यहाँ खोलें</Text>);
    const { style, allowFontScaling } = screen.getByTestId("words").props as { style: TextStyle; allowFontScaling?: boolean };
    unmount();
    const { fontSize = 0, lineHeight = 0 } = StyleSheet.flatten(style);
    return { fontSize, lineHeight, byThePhone: allowFontScaling !== false };
  }

  // Android 14 and later grow small numbers more than large ones, and a line's height is a large one. Left
  // to the phone, the first line loses the marks over its letters: "यहाँ" reads "यहॉ".
  it.each([1.15, 1.2, 1.3, 1.5, 1.8, 2])("at %s a line grows with its letters on Android 14 and later", async (fontScale) => {
    for (const variant of Object.keys(typeScale) as TextVariant[]) {
      const as = await drawn("android", 36, 1, { variant });
      const now = await drawn("android", 36, fontScale, { variant });
      expect(now.byThePhone).toBe(false);
      expect(now.fontSize).toBeGreaterThanOrEqual(as.fontSize);
      expect(now.lineHeight / now.fontSize).toBeCloseTo(as.lineHeight / as.fontSize, 5);
    }
  });

  it.each([
    // Android's own sizes: a small text grows by the whole of it, a title by less.
    ["caption", 1.3, 15.6],
    ["painterBody", 1.3, 20.55],
    ["title1", 1.3, 27],
    ["painterBody", 1.5, 23.25],
    ["painterBody", 2, 28.5],
    // Between two of its tables, half of each.
    ["painterBody", 1.4, 21.9],
    // No larger than the text itself allows.
    ["label", 2, 18.2],
  ] as const)("a %s at %s is %s large, as the phone would have it", async (variant, fontScale, size) => {
    expect((await drawn("android", 34, fontScale, { variant })).fontSize).toBeCloseTo(size, 5);
  });

  it("goes by the size a text is given, not only by its role", async () => {
    const set = await drawn("android", 34, 1.5, { style: { fontSize: 12, lineHeight: 18 } });
    expect(set).toEqual({ fontSize: 18, lineHeight: 27, byThePhone: false });
  });

  it("leaves alone a text that isn't to grow", async () => {
    const set = await drawn("android", 34, 1.5, { allowFontScaling: false, style: { fontSize: 12, lineHeight: 18 } });
    expect(set).toEqual({ fontSize: 12, lineHeight: 18, byThePhone: false });
  });

  it.each([
    ["the normal size", "android", 36, 1],
    ["small text", "android", 36, 0.85],
    // It grows letters and lines alike.
    ["Android 13", "android", 33, 1.3],
    ["an iPhone", "ios", 26, 1.3],
  ] as const)("is the phone's to grow at %s", async (_, os, version, fontScale) => {
    const set = await drawn(os, version, fontScale, { variant: "painterBody" });
    expect(set).toEqual({ fontSize: 16.5, lineHeight: 25, byThePhone: true });
  });
});
