import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * What Google Play is told about this app (docs/play-store.md: the Data safety form and the
 * permissions) holds only while the app is built the way it says. A library or a setting that would
 * make an answer untrue fails here first: change the form, the privacy policy
 * (HueVistaFrontEnd src/app/legal/privacy) and the document with it.
 */
const root = join(__dirname, "../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const app = JSON.parse(read("app.json")).expo as {
  plugins: (string | [string, Record<string, unknown>])[];
  android: { package: string; allowBackup: boolean; blockedPermissions: string[]; permissions?: string[] };
};
const packages = Object.keys(JSON.parse(read("package.json")).dependencies as Record<string, string>);
const plugin = (name: string) => {
  const found = app.plugins.find((p) => Array.isArray(p) && p[0] === name) as [string, Record<string, unknown>] | undefined;
  return found?.[1];
};

describe("what the store is told", () => {
  it("the app never reads where the phone is", () => {
    expect(packages).not.toContain("expo-location");
    expect(packages.filter((name) => /geolocation|maps/.test(name))).toEqual([]);
    // Blocked as well, so a library can't bring one back unnoticed.
    expect(app.android.blockedPermissions).toEqual(
      expect.arrayContaining([
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_BACKGROUND_LOCATION",
      ]),
    );
  });

  it("it has no microphone, no wide access to photos, and asks for nothing by name", () => {
    expect(plugin("expo-camera")).toMatchObject({ microphonePermission: false, recordAudioAndroid: false });
    expect(plugin("expo-image-picker")).toMatchObject({ microphonePermission: false });
    expect(app.android.blockedPermissions).toEqual(
      expect.arrayContaining(["android.permission.RECORD_AUDIO", "android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VISUAL_USER_SELECTED"]),
    );
    expect(app.android.permissions ?? []).toEqual([]);
  });

  it("no ads, no analytics, no crash reports, no notification token, and nothing for sale", () => {
    const telling = /sentry|crashlytics|firebase|analytics|amplitude|mixpanel|segment|posthog|admob|google-mobile-ads|fbsdk|appsflyer|branch|expo-notifications|expo-insights|iap|razorpay|purchases/;
    expect(packages.filter((name) => telling.test(name))).toEqual([]);
  });

  it("what the app keeps on the phone is not copied to Google's backup", () => {
    expect(app.android.allowBackup).toBe(false);
  });

  it("deleting an account is one tap from Me, and at the address the store is given", () => {
    expect(read("src/features/settings/SettingsBody.tsx")).toMatch(/\/delete-account/);
    expect(read("src/lib/open-web.ts")).toMatch(/deleteAccount: "\/legal\/delete-account"/);
  });
});
