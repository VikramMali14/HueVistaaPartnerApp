"""Temporary. Drives the app on an emulator against server.mjs and keeps its pictures.

  look.py PLAN    words: Hindi, launch day, a big and a small phone.   all: that and everything else.
"""
import glob, json, os, re, subprocess, sys, time, traceback, urllib.request

PKG = "com.gridstore.huevistaa.partner"
OUT = "pictures"
os.makedirs(OUT, exist_ok=True)
notes = []


def run(*args, timeout=60, binary=False):
    try:
        r = subprocess.run(args, capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return b"" if binary else "timeout"
    return r.stdout if binary else (r.stdout + r.stderr).decode("utf8", "replace")


def shell(cmd, **kw):
    return run("adb", "shell", cmd, **kw)


def server(query):
    urllib.request.urlopen(f"http://127.0.0.1:8099/__set?{query}", timeout=5).read()


def tree():
    for _ in range(4):
        shell("uiautomator dump /sdcard/look.xml", timeout=25)
        xml = run("adb", "exec-out", "cat", "/sdcard/look.xml")
        if "<node" in xml:
            return xml
        time.sleep(1)
    return ""


def box(xml, want):
    for m in re.finditer(r"<node [^>]*>", xml):
        n = m.group(0)
        if want in n:
            return [int(x) for x in re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups()]
    return None


def there(want, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        b = box(tree(), want)
        if b:
            return b
        time.sleep(0.4)
    raise RuntimeError(f"not on the screen: {want}")


def tap(want, timeout=20, wait=0.8):
    x1, y1, x2, y2 = there(want, timeout)
    shell(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
    time.sleep(wait)


def tid(name):
    return f'resource-id="{name}"'


def shot(name):
    png = run("adb", "exec-out", "screencap", "-p", binary=True)
    with open(f"{OUT}/{name}.png", "wb") as f:
        f.write(png)


def go(path, name=None, settle=2.0):
    shell(f"am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'huevistaapartner://{path}' {PKG}")
    time.sleep(settle)
    if name:
        shot(name)


def step(what, f):
    try:
        f()
    except Exception as e:  # noqa: BLE001 — one page that fails doesn't stop the rest
        notes.append(f"{what}: {e}")
        traceback.print_exc()
        shot(f"FAILED-{what}")


def start(tag, hindi, who="ramesh@example.com"):
    """A fresh app, in one language, signed in."""
    shell(f"pm clear {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    there(tid("welcome-email"), 40)
    time.sleep(1)
    if hindi:
        tap(tid("welcome-language"))
    shot(f"{tag}-welcome")
    if tag.endswith("big"):
        tap(tid("welcome-mobile"))
        time.sleep(1)
        shot(f"{tag}-phone")
        shell("input keyevent 4")
        shell("input keyevent 4") if box(tree(), tid("phone-input")) else None
    tap(tid("welcome-email"))
    tap(tid("email-input"))
    shell(f"input text {who}")
    time.sleep(0.5)
    shot(f"{tag}-email")
    tap(tid("password-input"))
    shell("input text correcthorse")
    time.sleep(0.4)
    tap(tid("email-submit"))
    time.sleep(3)


TOKEN = "A" * 27
LAUNCH = [
    ("painter", "home"),
    ("painter/rewards", "rewards"),
    ("painter/nearby", "nearby"),
    ("painter/profile", "me"),
    ("painter/points", "points"),
    (f"painter/claim/{TOKEN}", "claim"),
    ("painter/reward/VOUCHER_500", "reward"),
    ("painter/voucher/r1", "voucher"),
    ("painter/card", "card"),
    ("painter/type-code", "type-code"),
    ("painter/upload-board", "upload"),
    ("painter/points-rules", "rules"),
    ("delete-account", "delete"),
]
WORK = [
    ("painter", "work-home"),
    ("painter/work/team", "team"),
    ("painter/work/estimates/e2", "estimate"),
    ("painter/work/sites/s1", "site"),
    ("painter/work/shops/k1", "khata"),
    ("painter/reviews", "reviews"),
]


def tour(tag, pages):
    for path, name in pages:
        step(f"{tag}-{name}", lambda p=path, n=name: go(p, f"{tag}-{n}"))


def landed(tag):
    go(f"painter/claim/{TOKEN}")
    tap(tid("claim-go"))
    time.sleep(1.6)
    shot(f"{tag}-landed")


def small():
    shell("wm size 720x1280")
    shell("wm density 320")
    time.sleep(2)


def big():
    shell("wm size reset")
    shell("wm density reset")
    time.sleep(2)


def pdf(tag):
    """The board as a PDF, through Android's own file picker, read by the reader in its WebView."""
    run("adb", "push", "scripts/board-reader/fixtures/colour-board.pdf", "/sdcard/Download/colour-board.pdf")
    shell("am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/colour-board.pdf")
    go("painter/upload-board")
    tap(tid("upload-choose"), wait=3)
    shot(f"{tag}-picker")
    xml = tree()
    if not box(xml, "colour-board.pdf"):
        for want in ('content-desc="Show roots"', 'content-desc="रूट दिखाएं"'):
            if box(xml, want):
                tap(want)
        for want in ('text="Downloads"', 'text="डाउनलोड"'):
            if box(tree(), want):
                tap(want, wait=2)
                break
    tap("colour-board.pdf", 10, wait=1)
    for i in range(12):
        time.sleep(1)
        if box(tree(), tid("claim-go")):
            notes.append(f"{tag}: the PDF's QR was found in about {i + 1} s")
            break
    shot(f"{tag}-pdf-read")


def camera(tag):
    shell(f"pm grant {PKG} android.permission.CAMERA")
    go("painter/scan", f"{tag}-scan", 4)


def keyboard(tag):
    """A field low on the page, with the keyboard up: is it still in view?"""
    for path, field, name in (("painter/nearby", "nearby-pincode", "nearby"), ("painter/card", "card-address", "card"), ("painter/type-code", "type-code-field", "type-code")):
        def one(p=path, f=field, n=name):
            go(p)
            for _ in range(5):
                if box(tree(), tid(f)):
                    break
                shell("input swipe 500 1500 500 700 300")
                time.sleep(0.8)
            tap(tid(f), 6, wait=1.6)
            shot(f"{tag}-keys-{n}")
            shell("input keyevent 4")
            time.sleep(0.6)
        step(f"keys-{name}", one)


def offline(tag):
    shell("svc wifi disable; svc data disable")
    time.sleep(3)
    shell(f"am force-stop {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    time.sleep(6)
    shot(f"{tag}-offline")
    go("painter/rewards", f"{tag}-offline-rewards", 4)
    shell("svc wifi enable; svc data enable")
    time.sleep(6)
    shot(f"{tag}-online-again")


def launcher(tag):
    """The icon and its name among the phone's own, and the page while the app starts."""
    shell(f"am force-stop {PKG}")
    shell("input keyevent 3")
    time.sleep(1.5)
    shell("input swipe 540 1900 540 500 250")
    time.sleep(2)
    shot(f"{tag}-launcher")
    shell("input keyevent 3")
    time.sleep(1)
    shell(f"am start -n {PKG}/.MainActivity")
    shot(f"{tag}-starting")
    time.sleep(3)


def demo_bar(on):
    """A calm status bar for the store's pictures: ten o'clock, full battery, no notifications."""
    shell("settings put global sysui_demo_allowed 1")
    for c in (("enter", "clock -e hhmm 1000", "battery -e level 100 -e plugged false", "network -e wifi show -e level 4 -e fully true", "network -e mobile hide", "notifications -e visible false") if on else ("exit",)):
        shell(f"am broadcast -a com.android.systemui.demo -e command {c}")


STORE = [
    ("painter", "home"),
    (f"painter/claim/{TOKEN}", "claim"),
    ("painter/rewards", "rewards"),
    ("painter/vouchers", "vouchers"),
    ("painter/voucher/r1", "voucher"),
    ("painter/nearby", "nearby"),
    ("painter/card", "card"),
    ("painter/points", "points"),
    ("painter/reviews", "reviews"),
]


def store():
    server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=1")
    shell("wm size 1080x1920")
    shell("wm density 420")
    time.sleep(2)
    for lang in ("en", "hi"):
        demo_bar(False)
        step(f"store-start-{lang}", lambda: start(f"store-{lang}", lang == "hi"))
        demo_bar(True)
        for path, name in STORE:
            step(f"store-{lang}-{name}", lambda p=path, n=name: go(p, f"store-{lang}-{n}", 2.6))
        step(f"store-{lang}-landed", lambda: landed(f"store-{lang}"))
    demo_bar(False)
    big()


def emu(*args):
    return run("adb", "emu", *args, timeout=30).strip()


def scanning():
    """A board's QR on the wall of the emulator's own room: does the scanner read it?"""
    server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=1")
    start("scan", False)
    shell(f"pm grant {PKG} android.permission.CAMERA")
    notes.append("emu help: " + emu("help", "automation")[:500])
    notes.append("image: " + emu("virtualscene-image", "wall", os.path.abspath(".github/look/qr.png")))
    macros = sorted(glob.glob(os.environ["ANDROID_HOME"] + "/emulator/resources/macros/*"))
    notes.append("macros: " + " ".join(os.path.basename(m) for m in macros))
    go("painter/scan", "scan-room", 6)
    walk = next((m for m in macros if "image_room" in os.path.basename(m).lower()), None)
    if walk:
        notes.append("play: " + emu("automation", "play", walk))
    began = time.time()
    for i in range(40):
        time.sleep(0.5)
        if i % 4 == 0:
            shot(f"scan-walk-{i // 4:02d}")
        if box(tree(), tid("claim-go")):
            notes.append(f"scanned after about {time.time() - began:.0f} s")
            shot("scan-found")
            tap(tid("claim-go"))
            time.sleep(1.6)
            shot("scan-landed")
            return
    notes.append("the QR was not read")
    shot("scan-end")


def main(plan):
    if plan == "store":
        store()
        return report()
    if plan == "scan":
        step("scan", scanning)
        return report()
    server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0")
    step("start-hi", lambda: start("hi-big", True))
    tour("hi-big", LAUNCH)
    step("landed", lambda: landed("hi-big"))
    small()
    tour("hi-small", LAUNCH[:7])
    step("landed-small", lambda: landed("hi-small"))
    if plan == "all":
        step("scan-ask", lambda: go("painter/scan", "hi-small-scan-ask", 3))
        step("scan-small", lambda: camera("hi-small"))
        big()
        step("scan-big", lambda: camera("hi-big"))
        step("pdf", lambda: pdf("hi-big"))
        keyboard("hi-big")
        server("launch=0&books=1")
        shell(f"am force-stop {PKG}")
        tour("hi-big", WORK)
        # Large text, as an older painter sets it.
        shell("settings put system font_scale 1.3")
        time.sleep(2)
        server("launch=1&books=0")
        shell(f"am force-stop {PKG}")
        tour("hi-large-text", LAUNCH[:6])
        shell("settings put system font_scale 1.0")
        shell("cmd uimode night yes")
        time.sleep(2)
        tour("hi-dark", LAUNCH[:6])
        shell("cmd uimode night no")
        time.sleep(1)
        step("start-en", lambda: start("en-big", False))
        tour("en-big", LAUNCH[:6])
        # Killed and opened again: still signed in, with nothing but the phone's secure storage to go by.
        shell(f"am force-stop {PKG}")
        shell(f"am start -W -n {PKG}/.MainActivity")
        time.sleep(4)
        shot("en-big-reopened")
        step("start-shop", lambda: start("shop-big", False, "shop@example.com"))
        tour("shop-big", [("shop", "today"), ("shop/staff", "staff"), ("shop/me", "me")])
        step("offline", lambda: (start("en-net", False), offline("en-net")))
        step("launcher", lambda: launcher("en-net"))
    big()
    report()


def report():
    crash = shell("logcat -d -b crash | tail -25")
    js = shell("logcat -d -s ReactNativeJS:* AndroidRuntime:E | tail -30")
    with open("notes.json", "w") as f:
        json.dump({"notes": notes, "crash": crash[-1500:], "js": js[-1800:]}, f, ensure_ascii=False)


main(sys.argv[1])
