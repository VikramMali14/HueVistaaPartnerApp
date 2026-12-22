/** plugins/with-page-remade.js: the photo buttons go on working after the phone's text size is changed. */
import app from "../../app.json";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withOldPageEnded } = require("../../plugins/with-page-remade") as { withOldPageEnded: (kotlin: string) => string };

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
    expect(page).toMatch(/override fun onDestroy\(\) \{\s+if \(isChangingConfigurations\) \{\s+reactHost\?\.onHostDestroy\(this\)\s+\}\s+super\.onDestroy\(\)\s+\}/);
    expect(page).toContain("super.onCreate(null)");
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
