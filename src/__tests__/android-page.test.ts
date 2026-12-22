/** plugins/with-page-remade.js: the photo buttons go on working after the phone's text size is changed. */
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

describe("a page Android makes anew with the app running", () => {
  it("the app is built with it", () => {
    expect(app.expo.plugins).toContain("./plugins/with-page-remade");
  });

  it("React Native hears of the old page's end as it ends, before the new one starts", () => {
    const page = withOldPageEnded(PAGE);
    expect(page).toMatch(/override fun onDestroy\(\) \{\s+if \(isChangingConfigurations\) \{\s+reactHost\?\.onHostDestroy\(this\)\s+getSharedPreferences.*\s+\}\s+super\.onDestroy\(\)\s+\}/);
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
