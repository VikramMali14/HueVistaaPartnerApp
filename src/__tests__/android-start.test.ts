/** patches/react-native-screens+4.26.2.patch: the app doesn't stop by itself, as it starts or at a later page. */
import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";

import pkg from "../../package.json";

const root = join(__dirname, "../..");
const library = (file: string) => readFileSync(join(root, "node_modules/react-native-screens", file), "utf8");

describe("the app as it starts on Android", () => {
  // The library's native part is set up twice at every start, by two threads at the same moment. A listener that
  // each of them made and handed over could be freed by the other while React Native still asked it things.
  it("has one listener for the pages that go away, which nothing frees", () => {
    const proxy = library("android/src/main/cpp/NativeProxy.cpp");
    expect(proxy).toContain("static const std::shared_ptr<RNSScreenRemovalListener> instance");
    expect(proxy).not.toContain("[this](int tag)");
    expect(library("cpp/RNSScreenRemovalListener.cpp")).toContain("std::lock_guard<std::mutex> lock(listenerMutex_)");
  });

  it("gets the fixes in patches/ with every install", () => {
    const dir = join(root, "patches");
    const fixes = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".patch")) : [];
    for (const fix of fixes) {
      const [, name = "", version] = /^(.+)\+([^+]+)\.patch$/.exec(fix) ?? [];
      const installed = JSON.parse(readFileSync(join(root, "node_modules", name.replace("+", "/"), "package.json"), "utf8")) as { version: string };
      expect(`${name} ${installed.version}`).toBe(`${name} ${version}`);
    }
    if (fixes.length) expect((pkg.scripts as Record<string, string>).postinstall).toBe("patch-package");
  });
});
