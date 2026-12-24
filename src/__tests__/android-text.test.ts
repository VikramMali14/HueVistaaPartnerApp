/** plugins/with-measured-text.js: the setting that keeps the last word of a Hindi button on Android 15. */
import app from "../../app.json";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withStyle } = require("../../plugins/with-measured-text") as { withStyle: (xml: Styles) => Styles };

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

describe("text on Android 15 and later", () => {
  it("the app is built with it", () => {
    expect(app.expo.plugins).toContain("./plugins/with-measured-text");
  });

  it("the theme's texts break their lines where they were measured to", () => {
    const styles = withStyle(project()).resources.style!;
    const theme = styles.find((s) => s.$.name === "AppTheme")!;
    expect(theme.item).toEqual([
      { $: { name: "colorPrimary" }, _: "@color/colorPrimary" },
      { $: { name: "android:textViewStyle" }, _: "@style/MeasuredText" },
    ]);
    expect(styles.find((s) => s.$.name === "MeasuredText")?.item).toEqual([
      { $: { name: "android:useBoundsForWidth", "tools:targetApi": "35" }, _: "false" },
    ]);
  });

  it("running it again changes nothing", () => {
    const once = JSON.stringify(withStyle(project()));
    expect(JSON.stringify(withStyle(JSON.parse(once) as Styles))).toBe(once);
  });

  it("says so when there is no theme to change", () => {
    expect(() => withStyle({ resources: { style: [] } })).toThrow("AppTheme");
  });
});
