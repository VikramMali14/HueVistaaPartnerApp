const { withAndroidStyles } = require("expo/config-plugins");

/**
 * Android 10 and 11, on a phone with Back, Home and Recents along its foot: those buttons can be seen.
 *
 * The app draws behind them, and React Native has Android put a pale strip there with dark buttons
 * (dark, with light ones, on a dark phone), unless the theme says not to. The splash screen's theme
 * does say so on these two, and ours is laid over it without a word on the matter. The buttons were
 * left white, on a white page. From Android 12 the splash screen's theme asks for the strip itself.
 */
const CONTRAST = "android:enforceNavigationBarContrast";

/** The project's styles.xml, as Expo reads it, with the app's theme asking for the strip. */
function withStrip(xml) {
  const theme = (xml.resources.style ?? []).find((style) => style.$.name === "AppTheme");
  if (!theme) throw new Error("with-phone-buttons: the Android project has no AppTheme.");
  theme.item = [
    ...(theme.item ?? []).filter((item) => item.$.name !== CONTRAST),
    { $: { name: CONTRAST, "tools:targetApi": "29" }, _: "true" },
  ];
  return xml;
}

module.exports = (config) =>
  withAndroidStyles(config, (mod) => {
    mod.modResults = withStrip(mod.modResults);
    return mod;
  });
module.exports.withStrip = withStrip;
