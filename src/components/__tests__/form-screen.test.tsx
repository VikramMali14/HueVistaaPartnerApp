import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { DeviceEventEmitter, Dimensions, ScrollView, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { FormScreen } from "../FormScreen";
import { Button, Text } from "../ui";

jest.mock("expo-router", () => ({ useRouter: () => ({ canGoBack: () => true, back: jest.fn(), replace: jest.fn() }) }));

const insets = { frame: { x: 0, y: 0, width: 393, height: 851 }, insets: { top: 48, left: 0, right: 0, bottom: 24 } };

const show = () =>
  render(
    <SafeAreaProvider initialMetrics={insets}>
      <FormScreen
        icon="mail"
        title="Sign in with email"
        lead="The email and password of your account."
        footer={<Button label="Sign in" onPress={() => {}} />}
        footerMore={<Button variant="ghost" label="Sign in with mobile number" onPress={() => {}} />}
        after={<View testID="after" />}
      >
        <Text>Fields</Text>
      </FormScreen>
    </SafeAreaProvider>,
  );

const layout = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 353, height } } });
const form = (height: number) => fireEvent(screen.getByTestId("form-body"), "layout", layout(height));
const room = (height: number) => fireEvent(screen.UNSAFE_getByType(ScrollView), "layout", layout(height));
const keyboard = (up: boolean) =>
  act(async () => {
    const at = { screenX: 0, screenY: up ? 546 : 851, width: 393, height: up ? 305 : 0 };
    DeviceEventEmitter.emit(up ? "keyboardDidShow" : "keyboardDidHide", { duration: 0, easing: "keyboard", startCoordinates: at, endCoordinates: at });
  });

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

// With the largest text on a small phone the first field began under the button: nothing on the page
// showed where to type.
it("with very little room is its fields first: no picture, and the second way on under them", async () => {
  const page = () => within(screen.UNSAFE_getByType(ScrollView));
  show();
  expect(page().queryByText("Sign in with mobile number")).toBeNull();
  await act(async () => Dimensions.set({ window: { ...phone, width: 320, fontScale: 1.3 } }));
  expect(screen.queryByTestId("form-picture")).toBeNull();
  expect(page().getByText("Sign in with mobile number")).toBeOnTheScreen();
  expect(screen.getAllByText("Sign in with mobile number")).toHaveLength(1);
  // The main button keeps its place at the bottom.
  expect(page().queryByText("Sign in")).toBeNull();
  expect(screen.getByText("Sign in")).toBeOnTheScreen();
});

describe("a form over the keyboard", () => {
  it("has its picture and its second way on while there is room", async () => {
    show();
    form(480);
    room(670);
    expect(screen.getByTestId("form-picture")).toBeOnTheScreen();
    expect(screen.getByText("Sign in with mobile number")).toBeOnTheScreen();

    // The keyboard comes, and the form still fits over it.
    await keyboard(true);
    room(500);
    expect(screen.getByTestId("form-picture")).toBeOnTheScreen();
    expect(screen.getByText("Sign in with mobile number")).toBeOnTheScreen();
  });

  it("gives them up when the fields would go behind the button, and brings them back after", async () => {
    show();
    form(480);
    room(670);
    await keyboard(true);
    room(360);
    expect(screen.queryByTestId("form-picture")).toBeNull();
    expect(screen.queryByText("Sign in with mobile number")).toBeNull();
    // What the page is for stays: its name, its fields, its button, and what follows them.
    for (const kept of ["Sign in with email", "Fields", "Sign in"]) expect(screen.getByText(kept)).toBeOnTheScreen();
    expect(screen.getByTestId("after")).toBeOnTheScreen();

    // It fits again now, and holds still all the same.
    form(390);
    room(420);
    expect(screen.queryByTestId("form-picture")).toBeNull();

    await keyboard(false);
    expect(screen.getByTestId("form-picture")).toBeOnTheScreen();
    expect(screen.getByText("Sign in with mobile number")).toBeOnTheScreen();
  });

  it("on a very short phone gives up the lead too, and keeps the title beside the arrow", async () => {
    show();
    form(480);
    room(456);
    await keyboard(true);
    room(237);
    // Without its picture the form is measured again first: on most phones that is enough.
    form(350);
    expect(screen.getByText("The email and password of your account.")).toBeOnTheScreen();
    await act(async () => new Promise((done) => setTimeout(done, 120)));
    expect(screen.queryByText("The email and password of your account.")).toBeNull();
    for (const kept of ["Sign in with email", "Fields", "Sign in"]) expect(screen.getByText(kept)).toBeOnTheScreen();

    await keyboard(false);
    expect(screen.getByText("The email and password of your account.")).toBeOnTheScreen();
    expect(screen.getByTestId("form-picture")).toBeOnTheScreen();
  });

  // Android brings the field into view while the form still has its picture and its lead. Once they had gone, "Type the
  // code" lay above the screen on a small phone, and only the picture under it was left to see.
  it("doesn't rest below its own fields, at what follows them", async () => {
    const scrollTo = (ScrollView as unknown as { prototype: { scrollTo: jest.Mock } }).prototype.scrollTo;
    const at = (y: number) => fireEvent(screen.UNSAFE_getByType(ScrollView), "scroll", { nativeEvent: { contentOffset: { x: 0, y } } });
    show();
    form(480);
    room(456);
    await keyboard(true);
    room(237);
    at(290);
    form(350);
    await act(async () => new Promise((done) => setTimeout(done, 120)));
    scrollTo.mockClear();
    // All of it fits now: from its top.
    form(200);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });

    // Taller than its room, it ends where the room does.
    at(290);
    form(300);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 63, animated: false });

    // Somebody at its first field stays there.
    at(20);
    scrollTo.mockClear();
    form(310);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("makes room for a message that comes while the keyboard is up", async () => {
    show();
    form(480);
    room(670);
    await keyboard(true);
    room(500);
    expect(screen.getByTestId("form-picture")).toBeOnTheScreen();
    form(620);
    expect(screen.queryByTestId("form-picture")).toBeNull();
  });
});
