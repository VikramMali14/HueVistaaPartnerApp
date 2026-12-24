const { withMainActivity } = require("expo/config-plugins");

/**
 * Android makes the app's page anew, with the app still running, when the phone's text size or display
 * size is changed. Expo passes the old page's end on only after the new page has started
 * (ReactActivityDelegateWrapper.onDestroy), so for a moment there are two:
 *
 * - React Native takes no notice of the old page's end by then, and Expo's own camera and photo pickers
 *   are never made ready for the new page: "Take a photo" and "Choose a photo" fail until the app is closed.
 * - Both pages answer to Expo Router's one list of moves. When the old one moves on while the new one is
 *   still starting, the app stops: "Attempted to navigate before mounting the Root Layout component"
 *   (seen on Android 11, the size changed twice in a row; src/__tests__/android-page.test.tsx).
 *
 * So the old page is taken down, and React Native told of it, as it ends, as it is without Expo.
 *
 * At that end Expo also writes down which of its pickers were open and what number each answers to, for
 * an app the phone closes and opens anew within five minutes. The page made next gives out new numbers,
 * so in that app the camera's answer goes to the wrong picker: an older photo came in place of the new
 * one, and nothing was sent (Android 11, 13 and 16). That record is thrown away. The app has its own note
 * of a photo on its way (src/lib/phone-copies.ts).
 *
 * The same in SDK 58, and in what comes after it, on 22 December 2026. Take this out once
 * ReactActivityDelegateWrapper tells it in time.
 */
const PAGE = "class MainActivity : ReactActivity() {\n";
/** Where Expo keeps that record: expo-modules-core, DataPersistor.kt. */
const RECORD = "expo.modules.kotlin.PersistentDataManager";
const CODE = `  // From plugins/with-page-remade.js, which says why.
  override fun onDestroy() {
    if (isChangingConfigurations) {
      reactDelegate?.unloadApp()
      reactHost?.onHostDestroy(this)
      getSharedPreferences("${RECORD}", MODE_PRIVATE).edit().clear().apply()
    }
    super.onDestroy()
  }

`;

/** The project's MainActivity.kt, with that in it once. */
function withOldPageEnded(kotlin) {
  if (kotlin.includes(CODE)) return kotlin;
  if (!kotlin.includes(PAGE) || kotlin.includes("fun onDestroy")) {
    throw new Error("with-page-remade: MainActivity.kt isn't the one this was written for.");
  }
  return kotlin.replace(PAGE, () => PAGE + CODE);
}

module.exports = (config) =>
  withMainActivity(config, (mod) => {
    mod.modResults.contents = withOldPageEnded(mod.modResults.contents);
    return mod;
  });
module.exports.withOldPageEnded = withOldPageEnded;
module.exports.RECORD = RECORD;
