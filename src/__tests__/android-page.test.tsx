/** plugins/with-page-remade.js: the app goes on working after the phone's text size is changed. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render } from "@testing-library/react-native";
import { ExpoRoot } from "expo-router";
import requireContext from "expo-router/build/testing-library/require-context-ponyfill";
import { readFileSync } from "fs";
import { join } from "path";

import app from "../../app.json";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withOldPageEnded, RECORD } = require("../../plugins/with-page-remade") as { withOldPageEnded: (kotlin: string) => string; RECORD: string };

const PAGE = `package com.gridstore.huevistaa.partner

import com.facebook.react.ReactActivity

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }
}
`;

/** Answers of the phone's secure store that are still to come, oldest first. */
const mockReads: (() => void)[] = [];
/** A page is empty until the phone has said how much room its edges take. */
const mockPhone = { edgesKnown: true };
jest.mock("expo-secure-store", () => ({
  getItemAsync: () => new Promise((resolve) => mockReads.push(() => resolve("token"))),
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
}));
jest.mock("@/api/endpoints/auth", () => ({ authApi: { profile: () => new Promise(() => {}) } }));
jest.mock("react-native-safe-area-context", () => {
  const real = jest.requireActual("react-native-safe-area-context");
  const { createElement, useState } = jest.requireActual("react");
  return {
    ...real,
    SafeAreaProvider: (props: object) => {
      const [known] = useState(mockPhone.edgesKnown);
      return known ? createElement(real.SafeAreaProvider, props) : null;
    },
  };
});

describe("a page Android makes anew with the app running", () => {
  it("the app is built with it", () => {
    expect(app.expo.plugins).toContain("./plugins/with-page-remade");
  });

  it("the old page is taken down, and React Native hears of it, before the new one starts", () => {
    const page = withOldPageEnded(PAGE);
    expect(page).toMatch(
      /override fun onDestroy\(\) \{\s+if \(isChangingConfigurations\) \{\s+reactDelegate\?\.unloadApp\(\)\s+reactHost\?\.onHostDestroy\(this\)\s+getSharedPreferences.*\s+\}\s+super\.onDestroy\(\)\s+\}/,
    );
    expect(page).toContain("super.onCreate(null)");
  });

  /** Kept, it would hand the next photo to the wrong picker in an app the phone closed and opened anew. */
  it("throws away the record Expo makes at that end, and Expo still keeps it there", () => {
    expect(withOldPageEnded(PAGE)).toContain(`getSharedPreferences("${RECORD}", MODE_PRIVATE).edit().clear().apply()`);
    const expo = readFileSync(join(__dirname, "../../node_modules/expo-modules-core/android/src/main/java/expo/modules/kotlin/activityresult/DataPersistor.kt"), "utf8");
    expect(expo).toContain(`getSharedPreferences("${RECORD}"`);
  });

  it("running it again changes nothing", () => {
    const once = withOldPageEnded(PAGE);
    expect(withOldPageEnded(once)).toBe(once);
  });

  it("says so when the page isn't the one it knows", () => {
    expect(() => withOldPageEnded("class MainActivity : AppCompatActivity() {\n}")).toThrow("with-page-remade");
    expect(() => withOldPageEnded(PAGE.replace("onCreate(savedInstanceState: Bundle?)", "onDestroy()"))).toThrow("with-page-remade");
  });
});

describe("the old page and the new one", () => {
  const pages = requireContext(join(__dirname, "../../app"));
  const start = () => render(<ExpoRoot context={pages} location="/" />);
  const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));

  /** A painter's app, its page made anew before it has got as far as their home. What it says as it stops, or null. */
  async function pageMadeAnew({ oldEndsFirst }: { oldEndsFirst: boolean }): Promise<string | null> {
    mockReads.length = 0;
    await AsyncStorage.setItem("hvp.profile", JSON.stringify({ id: "p1", role: "PAINTER", fullName: "Ramesh Kumar", sides: [] }));
    mockPhone.edgesKnown = true;
    const old = start();
    await settle();
    expect(mockReads).toHaveLength(2);
    const oldReads = mockReads.splice(0);

    if (oldEndsFirst) old.unmount();
    mockPhone.edgesKnown = false;
    const next = start();
    try {
      // The old page's sign-in is read by now, and it sends the painter home.
      oldReads.forEach((read) => read());
      await settle();
      return null;
    } catch (stopped) {
      return (stopped as Error).message;
    } finally {
      if (!oldEndsFirst) old.unmount();
      next.unmount();
    }
  }

  // React says it all again on its way out.
  let said: jest.SpyInstance;
  beforeEach(() => {
    said = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => said.mockRestore());

  it("the app goes on when the old one is gone first", async () => {
    expect(await pageMadeAnew({ oldEndsFirst: true })).toBeNull();
  });

  /** Why the plugin takes it down. Once this fails, Expo Router has stopped sharing one list between two pages (as in SDK 58). */
  it("together they would stop it", async () => {
    expect(await pageMadeAnew({ oldEndsFirst: false })).toContain("Attempted to navigate before mounting the Root Layout component");
  });
});
