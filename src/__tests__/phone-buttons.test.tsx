/** The phone's own Back, Home and Recents, drawn over the foot of the app's pages, can always be seen. */
import { renderRouter, waitFor } from "expo-router/testing-library";
import { useColorScheme } from "react-native";

import app from "../../app.json";

const mockBar = jest.fn((_props: { style: string }) => null);
jest.mock("expo-navigation-bar", () => ({ NavigationBar: (props: { style: string }) => mockBar(props) }));

describe("the phone's own buttons", () => {
  it("stand on a strip of their own, which Android 10 and 11 leave out unless asked", () => {
    expect(app.expo.plugins).toContainEqual(["expo-navigation-bar", { enforceContrast: true }]);
  });

  it.each([
    ["light", "dark"],
    ["dark", "light"],
  ] as const)("in a %s app they are %s", async (phone, buttons) => {
    jest.mocked(useColorScheme).mockReturnValue(phone);
    await renderRouter("./app", { initialUrl: "/welcome" });
    await waitFor(() => expect(mockBar).toHaveBeenLastCalledWith({ style: buttons }));
  });
});
