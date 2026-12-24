const { withAndroidStyles } = require("expo/config-plugins");

/**
 * Android 15 and later: a text breaks its lines where React Native measured them to.
 *
 * Poppins draws the end of many Hindi words past the word's own width ("करें", "बोर्ड"). React Native
 * measures by the width; a TextView there breaks lines by what is drawn. So a button that was
 * measured as one line is set in two, the second falls outside it, and its last word is gone. React
 * Native turns this off itself from 0.88: take this plugin out with that upgrade.
 *
 * Older Androids don't know the setting and pass over it. The other half, keeping the last letter
 * from being cut at the edge on every Android, is in src/components/ui/Text.tsx.
 */
const STYLE = "MeasuredText";

/** The project's styles.xml, as Expo reads it, with the app's theme pointing at a text style of ours. */
function withStyle(xml) {
  const styles = xml.resources.style ?? [];
  const theme = styles.find((style) => style.$.name === "AppTheme");
  if (!theme) throw new Error("with-measured-text: the Android project has no AppTheme.");
  theme.item = [
    ...(theme.item ?? []).filter((item) => item.$.name !== "android:textViewStyle"),
    { $: { name: "android:textViewStyle" }, _: `@style/${STYLE}` },
  ];
  xml.resources.style = [
    ...styles.filter((style) => style.$.name !== STYLE),
    {
      $: { name: STYLE, parent: "Widget.AppCompat.TextView" },
      item: [{ $: { name: "android:useBoundsForWidth", "tools:targetApi": "35" }, _: "false" }],
    },
  ];
  return xml;
}

module.exports = (config) =>
  withAndroidStyles(config, (mod) => {
    mod.modResults = withStyle(mod.modResults);
    return mod;
  });
module.exports.withStyle = withStyle;
