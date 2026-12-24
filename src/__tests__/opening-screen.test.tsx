/** app/_layout.tsx: the opening screen goes, whatever the phone keeps the app waiting for. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, cleanup, render, screen } from "@testing-library/react-native";
import { ExpoRoot } from "expo-router";
import requireContext from "expo-router/build/testing-library/require-context-ponyfill";
import * as SplashScreen from "expo-splash-screen";
import { join } from "path";

import { getLanguage, setLanguage } from "@/i18n";

const mockPhone = { fonts: true, language: "en", keys: true };
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [mockPhone.fonts, null] }));
jest.mock("expo-localization", () => ({ getLocales: () => [{ languageCode: mockPhone.language }] }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(async () => true), hideAsync: jest.fn(async () => {}) }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: async () => {
    if (!mockPhone.keys) throw new Error("Could not decrypt the value for key hvp.refresh");
    return null;
  },
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
}));

const pages = requireContext(join(__dirname, "../../app"));
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const never = () => new Promise<never>(() => {});

describe("the opening screen", () => {
  beforeAll(() => void jest.useFakeTimers());
  afterAll(() => void jest.useRealTimers());
  beforeEach(() => {
    jest.mocked(SplashScreen.hideAsync).mockClear();
    mockPhone.fonts = true;
    mockPhone.language = "en";
    mockPhone.keys = true;
    setLanguage("en");
  });
  afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
  });

  it("goes as soon as the app knows its fonts, its language and who this is", async () => {
    render(<ExpoRoot context={pages} location="/" />);
    await wait(500);
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    expect(screen.getByTestId("welcome-email")).toBeTruthy();
  });

  it("goes to the first page when the phone can't read the sign-in it kept", async () => {
    mockPhone.keys = false;
    render(<ExpoRoot context={pages} location="/" />);
    await wait(500);
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    expect(screen.getByTestId("welcome-email")).toBeTruthy();
  });

  it("goes after eight seconds when the fonts never come: the phone's own letters do", async () => {
    mockPhone.fonts = false;
    render(<ExpoRoot context={pages} location="/" />);
    await wait(7_500);
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
    await wait(1_000);
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    expect(screen.getByTestId("welcome-email")).toBeTruthy();
  });

  it("goes after eight seconds when the phone never says what was kept on it: in the phone's language", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockImplementation(never);
    mockPhone.language = "hi";
    render(<ExpoRoot context={pages} location="/" />);
    await wait(7_500);
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
    await wait(1_000);
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    expect(getLanguage()).toBe("hi");
    expect(screen.getByTestId("welcome-email")).toBeTruthy();
  });
});
