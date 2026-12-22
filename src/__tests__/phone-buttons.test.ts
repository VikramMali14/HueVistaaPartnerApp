/** plugins/with-phone-buttons.js: the phone's own Back and Home can be seen on Android 10 and 11. */
import app from "../../app.json";
/* eslint-disable @typescript-eslint/no-require-imports */
const { withStrip } = require("../../plugins/with-phone-buttons") as { withStrip: (xml: Styles) => Styles };
const { withStyle } = require("../../plugins/with-measured-text") as { withStyle: (xml: Styles) => Styles };
/* eslint-enable @typescript-eslint/no-require-imports */

interface Style {
  $: Record<string, string>;
  item?: { $: Record<string, string>; _: string }[];
}
interface Styles {
  resources: { style?: Style[] };
}
const project = (): Styles => ({
  resources: {
    style: [
      { $: { name: "AppTheme", parent: "Theme.AppCompat.DayNight.NoActionBar" }, item: [{ $: { name: "colorPrimary" }, _: "@color/colorPrimary" }] },
      { $: { name: "Theme.App.SplashScreen", parent: "Theme.SplashScreen" } },
    ],
  },
});
const theme = (xml: Styles) => xml.resources.style!.find((s) => s.$.name === "AppTheme")!.item!;

describe("the phone's own buttons", () => {
  it("the app is built with it", () => {
    expect(app.expo.plugins).toContain("./plugins/with-phone-buttons");
  });

  it("the theme asks for the strip behind them, which the splash screen's theme leaves out", () => {
    expect(theme(withStrip(project()))).toEqual([
      { $: { name: "colorPrimary" }, _: "@color/colorPrimary" },
      { $: { name: "android:enforceNavigationBarContrast", "tools:targetApi": "29" }, _: "true" },
    ]);
  });

  it("goes with the texts' own setting, whichever comes first, and changes nothing the second time", () => {
    const names = (xml: Styles) => theme(xml).map((item) => item.$.name).sort();
    const both = ["android:enforceNavigationBarContrast", "android:textViewStyle", "colorPrimary"];
    expect(names(withStyle(withStrip(project())))).toEqual(both);
    expect(names(withStrip(withStyle(project())))).toEqual(both);
    const once = JSON.stringify(withStrip(project()));
    expect(JSON.stringify(withStrip(JSON.parse(once) as Styles))).toBe(once);
  });

  it("says so when there is no theme to change", () => {
    expect(() => withStrip({ resources: { style: [] } })).toThrow("AppTheme");
  });
});
