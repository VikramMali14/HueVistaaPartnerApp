import { useNetInfo } from "@react-native-community/netinfo";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ColourScreen } from "../ColourScreen";
import { Text } from "../Text";

jest.mock("expo-router", () => ({ useIsFocused: () => true }));

const phone = (top: number) => ({ frame: { x: 0, y: 0, width: 393, height: 851 }, insets: { top, left: 0, right: 0, bottom: 24 } });
const show = async (top = 48) => {
  render(
    <SafeAreaProvider initialMetrics={phone(top)}>
      <ColourScreen hue="points" title="Home">
        <Text>A long page</Text>
      </ColourScreen>
    </SafeAreaProvider>,
  );
  await act(async () => {}); // The icon font and the reduced-motion setting are read.
  fireEvent(screen.UNSAFE_getAllByType(LinearGradient)[0]!, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 300 } } });
};

describe("a page scrolled up behind the phone's clock", () => {
  it("passes under the top of its own block, which stays where it was", async () => {
    await show();
    const strip = screen.getByTestId("status-strip");
    expect(StyleSheet.flatten(strip.props.style)).toMatchObject({ position: "absolute", top: 0, height: 48, overflow: "hidden" });
    // Never in the way of a finger on the page under it.
    expect(strip.props.pointerEvents).toBe("none");
    const [block, held] = screen.UNSAFE_getAllByType(LinearGradient);
    // The same block, as tall, so that at rest the two are one.
    expect(StyleSheet.flatten(held!.props.style)).toEqual({ height: 300 });
    expect(held!.props.colors).toEqual(block!.props.colors);
  });

  it("needs nothing where the page starts under the status bar, as in a browser", async () => {
    await show(0);
    expect(screen.queryByTestId("status-strip")).toBeNull();
  });

  it("leaves the place to the bar that says there is no connection", async () => {
    jest.mocked(useNetInfo).mockReturnValue({ isConnected: false } as ReturnType<typeof useNetInfo>);
    await show();
    expect(screen.getByTestId("offline")).toBeTruthy();
    expect(screen.queryByTestId("status-strip")).toBeNull();
  });
});
