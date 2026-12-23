import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { DeviceEventEmitter, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Banner, Button, CodeInput, ColourScreen, PhoneField, Reply, Screen, Sheet, TextField } from "..";

jest.mock("expo-router", () => ({ useIsFocused: () => true, useRouter: () => ({ canGoBack: () => true, back: jest.fn(), replace: jest.fn() }) }));

type Measure = (this: { props?: { testID?: string; style?: unknown } }, done: (x: number, y: number, width: number, height: number) => void) => void;
const views = (View as unknown as { prototype: { measureInWindow: Measure } }).prototype;
const page = (ScrollView as unknown as { prototype: Record<"scrollTo" | "getNativeScrollRef" | "getInnerViewRef", jest.Mock> }).prototype;
const measured = views.measureInWindow;

/** Where things stand on the page, from its top, and how tall the page's room on the screen is. */
let stands: Record<string, [y: number, height: number]>;
let room: number;
let scrolled: number;
const TOP = 80;
const at = (y: number, height: number) => ({ measureInWindow: (done: (...place: number[]) => void) => done(0, y, 320, height) });

beforeEach(() => {
  room = 300;
  scrolled = 0;
  stands = {};
  page.scrollTo.mockClear();
  page.getNativeScrollRef.mockImplementation(() => at(TOP, room));
  page.getInnerViewRef.mockImplementation(() => at(TOP - scrolled, 2000));
  views.measureInWindow = function (done) {
    // A field's box is the one with an edge; all of the field has no name of its own.
    const border = StyleSheet.flatten(this.props?.style as object) as { borderWidth?: number } | undefined;
    const [y, height] = stands[this.props?.testID ?? (border?.borderWidth ? "box" : "all")] ?? [0, 0];
    done(0, TOP - scrolled + y, 320, height);
  };
});
afterEach(() => {
  views.measureInWindow = measured;
  page.getNativeScrollRef.mockReset();
  page.getInnerViewRef.mockReset();
});

const frame = { frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 24, left: 0, right: 0, bottom: 48 } };
const show = (ui: React.ReactElement) => render(ui, { wrapper: ({ children }) => <SafeAreaProvider initialMetrics={frame}>{children}</SafeAreaProvider> });
const still = () => act(async () => new Promise((done) => setTimeout(done, 170)));
const wentTo = (y: number) => expect(page.scrollTo).toHaveBeenLastCalledWith({ y, animated: true });
const stayed = () => expect(page.scrollTo).not.toHaveBeenCalled();
const changes = async () => {
  fireEvent(screen.UNSAFE_getByType(ScrollView), "contentSizeChange", 320, 900);
  await still();
};

/** An email box and what was said about it. The box is "box" and all of the field "all" in `stands`. */
const signIn = (refused: string | null = null) => (
  <Screen scroll>
    <TextField label="Email" />
    {refused ? <Banner tone="danger" message={refused} testID="refusal" /> : null}
  </Screen>
);
const tapped = () => act(async () => void fireEvent(screen.getByLabelText("Email"), "focus"));
const keyboard = (up: boolean) => act(async () => void DeviceEventEmitter.emit(up ? "keyboardDidShow" : "keyboardDidHide", { endCoordinates: { screenY: 300 } }));

// "Email or password is wrong" came up under the button on a small phone: pressing "Sign in" did nothing.
it("brings a refusal under the button into view", async () => {
  const form = (error: string | null) => (
    <Screen scroll footer={<Button label="Sign in" onPress={() => {}} />}>
      {error ? <Banner tone="danger" message={error} testID="refusal" /> : null}
    </Screen>
  );
  stands.refusal = [340, 90];
  const { rerender } = show(form(null));
  await still();
  expect(page.scrollTo).not.toHaveBeenCalled();

  rerender(form("Email or password is wrong."));
  await still();
  // Its foot, and a little room under it, at the foot of the page.
  wentTo(340 + 90 + 12 - 300);
});

it("leaves the page alone when the message is in view already, only informs, or was there from the start", async () => {
  stands = { refusal: [120, 90], note: [900, 90], declined: [1200, 90] };
  show(
    <Screen scroll>
      <Banner tone="danger" message="Try again." testID="refusal" />
      <Banner tone="info" message="Good to know." testID="note" />
      <Banner tone="danger" reply={false} message="The customer said no." testID="declined" />
    </Screen>,
  );
  await still();
  expect(page.scrollTo).not.toHaveBeenCalled();
});

// "Type the code" with a wrong one: only the box's red edge was left to see.
it("shows a field's error with its box, and never less than the box", async () => {
  stands = { all: [40, 260], box: [70, 60] };
  room = 200;
  const field = (error: string | null) => (
    <Screen scroll>
      <TextField label="The code under the QR" error={error} />
    </Screen>
  );
  const { rerender } = show(field(null));
  rerender(field("That isn't one of our codes."));
  await still();
  // The error's foot would be at 112, with the box gone from the top.
  wentTo(70 - 12);

  // With less to say both fit, and the box needn't be at the top.
  stands.all = [40, 170];
  rerender(field("Not ours."));
  await still();
  wentTo(40 + 170 + 12 - 200);
});

it.each([
  ["a mobile number", (error: string | null) => <PhoneField label="Mobile number" value="" onChangeDigits={() => {}} error={error} />],
  ["a code", (error: string | null) => <CodeInput label="Code" value="" onChange={() => {}} error={error} autoFocus={false} />],
])("does the same for %s", async (_, field) => {
  stands = { all: [250, 120], box: [270, 60] };
  const { rerender } = show(<Screen scroll>{field(null)}</Screen>);
  rerender(<Screen scroll>{field("Wrong.")}</Screen>);
  await still();
  wentTo(250 + 120 + 12 - 300);
});

// "Save" is pinned to the bottom; what it says may be far above.
it("goes back up to a message over what is being looked at", async () => {
  scrolled = 600;
  stands.refusal = [100, 90];
  show(
    <ColourScreen hue="points" title="My card" back="/painter/profile" footer={<Button label="Save" onPress={() => {}} />}>
      <Banner tone="danger" message="Couldn't save." testID="refusal" />
    </ColourScreen>,
  );
  await still();
  // Clear of the phone's own bar, which this page runs up behind.
  wentTo(100 - 12 - 24);
});

it("keeps it clear of the round Scan button, which stands over the foot of a tab's page", async () => {
  stands.offer = [340, 90];
  show(
    <ColourScreen hue="customers" title="Customers">
      <Reply said="302021" testID="offer">
        <Button label="Yes, save it" onPress={() => {}} />
      </Reply>
    </ColourScreen>,
  );
  await still();
  wentTo(340 + 90 + 12 - (300 - 24));
});

it("goes to the first of two fields refused at once", async () => {
  scrolled = 500;
  stands = { first: [100, 90], second: [300, 90] };
  show(
    <Screen scroll>
      <Banner tone="danger" message="The name is too short." testID="first" />
      <Banner tone="danger" message="So is the address." testID="second" />
    </Screen>,
  );
  await still();
  expect(page.scrollTo).toHaveBeenCalledTimes(1);
  wentTo(100 - 12);
});

it("looks again when the page changes under it, until the page is moved by hand", async () => {
  stands.refusal = [340, 90];
  show(
    <Screen scroll>
      <Banner tone="danger" message="Wrong." testID="refusal" />
    </Screen>,
  );
  await still();
  wentTo(142);

  // The keyboard went, and the form's picture came back over the message.
  scrolled = 142;
  stands.refusal = [500, 90];
  room = 400;
  const scroller = screen.UNSAFE_getByType(ScrollView);
  fireEvent(scroller, "contentSizeChange", 320, 900);
  await still();
  wentTo(500 + 90 + 12 - 400);

  page.scrollTo.mockClear();
  scrolled = 0;
  fireEvent(scroller, "scrollBeginDrag");
  fireEvent(scroller, "contentSizeChange", 320, 950);
  await still();
  expect(page.scrollTo).not.toHaveBeenCalled();
});

// "Save" failed, and the painter taps the next field down: its keyboard changes the page's height.
it("lets go of a message that would take the field being typed in out of view", async () => {
  stands = { refusal: [40, 90], all: [490, 90], box: [520, 56] };
  show(signIn("Couldn't save."));
  await still();
  stayed();

  // Android has brought the field into view over its keyboard, and the message has gone up out of it.
  scrolled = 400;
  room = 200;
  await tapped();
  await changes();
  // The keyboard goes: the page stays where the painter left it.
  room = 300;
  await keyboard(false);
  await changes();
  stayed();
});

it("shows the message and the field being typed in when there is room for both", async () => {
  stands = { refusal: [150, 90], all: [49, 87], box: [80, 56] };
  show(signIn("Email or password is wrong."));
  await still();
  stayed();

  // The field, right over the message, is tapped again.
  room = 200;
  await tapped();
  await changes();
  wentTo(150 + 90 + 12 - 200);
});

it("answers a press even when that takes the field being typed in out of view", async () => {
  stands = { refusal: [340, 90], all: [69, 87], box: [100, 56] };
  const { rerender } = show(signIn());
  await tapped();
  rerender(signIn("Email or password is wrong."));
  await still();
  wentTo(340 + 90 + 12 - 300);

  // And doesn't take it back when the page changes once more.
  scrolled = 142;
  page.scrollTo.mockClear();
  await changes();
  stayed();
});

// A wrong password, the keyboard put away, then the email tapped to put it right: the form gave up its
// picture for the keyboard, everything moved up, and the email went out at the top of the page.
it("keeps the field being typed in in view when the page changes round it", async () => {
  stands = { refusal: [380, 90], all: [180, 87], box: [211, 56] };
  scrolled = 182;
  show(signIn("Email or password is wrong."));
  await still();
  stayed();

  await tapped();
  await keyboard(true);
  room = 180;
  stands = { refusal: [250, 90], all: [50, 87], box: [81, 56] };
  scrolled = 172;
  await changes();
  // Its label too.
  wentTo(50 - 12);
});

it("does so for a field that had the focus all along, when its keyboard comes back", async () => {
  stands = { all: [50, 87], box: [81, 56] };
  show(signIn());
  await tapped();
  // The page was moved by hand, and the keyboard put away.
  fireEvent(screen.UNSAFE_getByType(ScrollView), "scrollBeginDrag");
  scrolled = 160;
  await changes();
  await keyboard(false);
  await changes();
  stayed();

  await keyboard(true);
  await changes();
  wentTo(50 - 12);
});

it("shows the label of the field being typed in as well, where there is room for both", async () => {
  stands = { all: [80, 87], box: [111, 56] };
  scrolled = 100;
  show(signIn());
  await tapped();
  room = 105;
  await changes();
  // The box alone: with its label it would fill the page.
  stayed();

  room = 180;
  await changes();
  wentTo(80 - 12);
});

it("leaves alone a field that can be seen, to within its edge", async () => {
  stands = { all: [97, 110], box: [128, 56] };
  show(signIn());
  await tapped();
  // As far as Android scrolls for it: what is typed is in view, the box's edge and its hint aren't.
  room = 182;
  await changes();
  stayed();
});

it("forgets a message that has gone", async () => {
  stands.refusal = [340, 90];
  const { rerender } = show(<Screen scroll><Banner tone="danger" message="Wrong." testID="refusal" /></Screen>);
  rerender(<Screen scroll>{null}</Screen>);
  await still();
  expect(page.scrollTo).not.toHaveBeenCalled();
});

it("works in a sheet, and for a button that comes up in answer", async () => {
  stands.offer = [400, 80];
  show(
    <Sheet visible onClose={() => {}} title="Your PIN code">
      <Reply said="302021" testID="offer">
        <Button label="Use this place" onPress={() => {}} />
      </Reply>
    </Sheet>,
  );
  await still();
  wentTo(400 + 80 + 12 - 300);
});
