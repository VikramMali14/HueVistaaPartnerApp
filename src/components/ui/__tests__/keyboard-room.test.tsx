import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { DeviceEventEmitter, Platform, StyleSheet, type ViewStyle } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { KeyboardRoom } from "../KeyboardRoom";
import { Sheet } from "../Sheet";
import { Text } from "../Text";

const insets = { frame: { x: 0, y: 0, width: 393, height: 851 }, insets: { top: 48, left: 0, right: 0, bottom: 24 } };
const layout = (height: number, y = 0) => ({ nativeEvent: { layout: { x: 0, y, width: 393, height } } });

const keyboard = (top: number | null) =>
  act(async () => {
    const at = { screenX: 0, screenY: top ?? 851, width: 393, height: top === null ? 0 : 851 - top };
    DeviceEventEmitter.emit(top === null ? "keyboardDidHide" : "keyboardDidShow", { duration: 0, easing: "keyboard", startCoordinates: at, endCoordinates: at });
  });

afterEach(async () => {
  await keyboard(null);
  jest.restoreAllMocks();
});

describe("a page over the keyboard, on Android", () => {
  beforeEach(() => jest.replaceProperty(Platform, "OS", "android"));

  const page = () => (
    <KeyboardRoom style={{ flex: 1 }}>
      <Text>Continue</Text>
    </KeyboardRoom>
  );
  const under = () => (StyleSheet.flatten(screen.root.props.style) as ViewStyle).paddingBottom;

  it("ends where the keyboard starts, and is whole again without it", async () => {
    render(page());
    // The page starts under the status bar and ends over the phone's own buttons.
    fireEvent(screen.root, "layout", layout(779, 48));
    expect(under()).toBe(0);
    await keyboard(546);
    expect(under()).toBe(827 - 546);
    await keyboard(520);
    expect(under()).toBe(827 - 520);
    await keyboard(null);
    expect(under()).toBe(0);
  });

  it("does so too when it opens with the keyboard already up", async () => {
    await keyboard(546);
    render(page());
    fireEvent(screen.root, "layout", layout(779, 48));
    expect(under()).toBe(827 - 546);
  });
});

describe("a sheet with a field in it", () => {
  const panel = () => {
    let at = screen.getByText("Your reply").parent;
    while (at && (StyleSheet.flatten(at.props.style) as ViewStyle | undefined)?.position !== "absolute") at = at.parent;
    return StyleSheet.flatten(at?.props.style) as ViewStyle;
  };

  it("stands on the keyboard, no taller than what is left of the screen", async () => {
    render(
      <SafeAreaProvider initialMetrics={insets}>
        <Sheet visible onClose={() => {}} testID="sheet">
          <Text>Your reply</Text>
        </Sheet>
      </SafeAreaProvider>,
    );
    fireEvent(screen.getByTestId("sheet"), "layout", layout(851));
    expect(panel()).toMatchObject({ bottom: 0, maxHeight: "85%" });
    const resting = panel().paddingBottom as number;

    await keyboard(546);
    expect(panel()).toMatchObject({ bottom: 851 - 546, maxHeight: 546 - 48 - 8 });
    // The phone's own buttons are under the keyboard now: no room is kept for them.
    expect(panel().paddingBottom).toBe(resting - 24);

    await keyboard(null);
    expect(panel()).toMatchObject({ bottom: 0, maxHeight: "85%", paddingBottom: resting });
  });
});
