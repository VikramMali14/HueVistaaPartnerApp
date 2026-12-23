"""Temporary. Drives the app on an emulator against server.mjs and keeps its pictures.

  look.py PLAN    words: Hindi, launch day, a big and a small phone.   day: that, the camera and a PDF.
                  forms: every form with its keyboard, on three phones.   rest: the books, large text, dark, a shop, offline.
                  scan: the scanner.   store: the store's pictures.
                  doing: presses the buttons for real: photos, a voucher, the card, the PIN code, signing out, deleting.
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
    for i in range(30):
        try:
            return urllib.request.urlopen(f"http://127.0.0.1:8099/__set?{query}", timeout=5).read()
        except OSError:
            if i == 29:
                raise
            time.sleep(1)


def tree():
    for _ in range(4):
        shell("rm -f /sdcard/look.xml; uiautomator dump /sdcard/look.xml", timeout=25)
        xml = run("adb", "exec-out", "cat", "/sdcard/look.xml")
        if "<node" in xml:
            # The app keeps two words together with a space that doesn't break.
            return xml.replace("\u00a0", " ").replace("&#160;", " ")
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


def tall(name, xml=None):
    """How much of a thing is in view, in pixels; 0 when it isn't."""
    b = box(xml or tree(), tid(name))
    return b[3] - b[1] if b else 0


def fresh(tag, hindi):
    """A fresh app, in one language, at its first page."""
    shell(f"pm clear {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    there(tid("welcome-email"), 40)
    time.sleep(1)
    if hindi:
        tap(tid("welcome-language"))
    shot(f"{tag}-welcome")


def start(tag, hindi, who="ramesh@example.com"):
    """Signed in with an email and a password."""
    fresh(tag, hindi)
    tap(tid("welcome-email"))
    tap(tid("email-input"))
    shell(f"input text {who}")
    time.sleep(0.8)
    shot(f"{tag}-email")
    if tall("password-input") > 60:
        tap(tid("password-input"))
    else:
        notes.append(f"{tag}: the password box is out of sight while the email is typed")
        shell("input keyevent 66")
        time.sleep(0.8)
    shell("input text correcthorse")
    time.sleep(0.8)
    shot(f"{tag}-both-typed")
    tap(tid("email-submit"))
    time.sleep(3)
    if box(tree(), tid("email-submit")):
        # The tool had the button where it was before the keyboard: the tap typed a letter.
        notes.append(f"{tag}: the tap missed the button; typed again, and sent with the keyboard")
        tap(tid("password-input"))
        shell("input keyevent 123")
        shell("input keyevent " + " ".join(["67"] * 24))
        shell("input text correcthorse")
        time.sleep(0.8)
        shell("input keyevent 66")
        time.sleep(4)
    if box(tree(), tid("welcome-email")) or box(tree(), tid("email-submit")):
        notes.append(f"{tag}: NOT signed in")
        shot(f"FAILED-{tag}-signin")


def start_by_code(tag, hindi):
    """Signed in with a mobile number and the code sent to it, as most painters will."""
    fresh(tag, hindi)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.2)
    shell("input text 9876543210")
    time.sleep(0.8)
    shot(f"{tag}-phone")
    tap(tid("phone-send"))
    # The code's own field can't be seen (the six boxes are drawn from it): its button can.
    try:
        there(tid("code-continue"), 8)
    except RuntimeError:
        notes.append(f"{tag}: the code page's button is out of sight")
    time.sleep(1.4)
    shell("input text 1234")
    time.sleep(0.6)
    left = tall("code-continue")
    shot(f"{tag}-code")
    if left < 60:
        notes.append(f"{tag}: only {left} px of the code page's button in view over the keyboard")
    shell("input text 56")
    time.sleep(4)
    if not box(tree(), tid("painter-scan")):
        notes.append(f"{tag}: after the code, the home page isn't there")
    shot(f"{tag}-signed-in")


def nobody(tag, hindi):
    """A number no account holds: what the page says over the keyboard, where its button goes, and coming back."""
    fresh(tag, hindi)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.2)
    shell("input text 9000000000")
    time.sleep(0.8)
    tap(tid("phone-send"))
    there(tid("no-account-painter"), 12)
    time.sleep(1.2)
    shot(f"{tag}-says")
    if tall("no-account-painter") < 100 or tall("no-account-shop") < 90:
        notes.append(f"{tag}: a way on is cut off")
    website_and_back(tag, "90000 00000")
    # A homeowner's number is told only after its code. Its page gives way to the number's behind the website.
    fresh(f"{tag}-code", hindi)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.2)
    shell("input text 9000000001")
    time.sleep(0.8)
    tap(tid("phone-send"))
    there(tid("code-input"), 12)
    time.sleep(1.5)
    shell("input text 123456")
    there(tid("no-account-painter"), 12)
    time.sleep(1.2)
    shot(f"{tag}-code-says")
    website_and_back(f"{tag}-code", "90000 00001")


def texted(tag, hindi):
    """The code's page: whether the phone sees the field, and offers the code once the message is in."""
    fresh(tag, hindi)
    shell("cmd autofill set log_level verbose")
    notes.append(f"{tag}: autofill by " + shell("settings get secure autofill_service").strip()[:120])
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.2)
    shell("input text 9876543210")
    time.sleep(0.8)
    shell("logcat -c")
    tap(tid("phone-send"))
    there(tid("code-continue"), 12)
    time.sleep(2.5)
    notes.append(f"{tag}: the field is " + ("seen" if box(tree(), tid("code-input")) else "NOT SEEN"))
    shot(f"{tag}-empty")
    asked = shell("dumpsys autofill | grep -iE 'mCurrentViewId|smsOTPCode|mComponentName|Session:|mSaveOnAllViewsInvisible' | head -12")
    notes.append(f"{tag}: dumpsys: " + re.sub(r"\s+", " ", asked)[:500])
    run("adb", "emu", "sms", "send", "+919100000000", "123456 is your HueVistaa OTP. It is valid for 10 minutes. Do not share it with anyone.")
    time.sleep(4)
    shot(f"{tag}-texted")
    time.sleep(6)
    shot(f"{tag}-texted-later")
    log = shell("logcat -d -v brief | grep -iE 'autofill|SmsCode|smsretriever|otp' | grep -v 'uiautomator' | tail -40")
    notes.append(f"{tag}: log: " + re.sub(r"\s+", " ", log)[-1500:])
    # The offer is the keyboard's or the system's own window.
    shell("uiautomator dump --windows /sdcard/all.xml", timeout=25)
    every = run("adb", "exec-out", "cat", "/sdcard/all.xml")
    offer = next((n for n in re.findall(r"<node [^>]*>", every) if "123456" in n and "HueVistaa" not in n and PKG not in n), None)
    notes.append(f"{tag}: offered: " + (offer[:400] if offer else "no window holds the code"))
    if offer:
        x1, y1, x2, y2 = (int(x) for x in re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', offer).groups())
        shell(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
        time.sleep(4)
        shot(f"{tag}-offer-taken")


def website_and_back(tag, number):
    tap(tid("no-account-painter"), wait=0)
    # What the page shows while the browser is still on its way.
    shot(f"{tag}-pressed")
    time.sleep(6)
    notes.append(f"{tag}: in front " + shell("dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'").strip()[:150])
    shot(f"{tag}-website")
    for _ in range(4):
        if box(tree(), tid("phone-came-back")):
            break
        shell("input keyevent 4")
        time.sleep(2)
    there(tid("phone-came-back"), 6)
    left = tall("phone-send")
    shot(f"{tag}-back")
    notes.append(f"{tag}: back, with the number " + ("still there" if number in tree() else "GONE") + f", and {left} px of Send code")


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


def tour(tag, pages, cold=False):
    if cold:  # just closed: the first link only starts the app
        go(pages[0][0], settle=5)
    for path, name in pages:
        step(f"{tag}-{name}", lambda p=path, n=name: go(p, f"{tag}-{n}"))


def scrolled(tag, path, name, screens, swipe="540 1750 540 650"):
    """The rest of a long page, a screen at a time."""
    go(path)
    for n in range(2, screens + 2):
        shell(f"input swipe {swipe} 500")
        time.sleep(1.2)
        shot(f"{tag}-{name}-{n}")


def landed(tag):
    go(f"painter/claim/{TOKEN}")
    tap(tid("claim-go"))
    time.sleep(1.6)
    shot(f"{tag}-landed")


def stopped(n, what, old, now):
    """Everything the phone kept about one stop, in the job's log."""
    print(f"##### STOP {n}: {what}; process {old} -> {now or 'none'}", flush=True)
    text = shell("logcat -d -b crash")
    print(text[-24000:], flush=True)
    shell("logcat -b crash -c")
    print(f"##### LAST WORDS {n}", flush=True)
    print("\n".join(l[:300] for l in shell(f"logcat -d -v threadtime -b main -b system | grep ' {old} ' | tail -60").splitlines()), flush=True)
    newest = shell("ls -t /data/tombstones 2>/dev/null | head -1").strip()
    if newest:
        body = shell(f"cat /data/tombstones/{newest}").splitlines()
        print(f"##### TOMBSTONE {n}: {newest}, {len(body)} lines", flush=True)
        print("\n".join(l[:260] for l in body[:130]), flush=True)
        names = [l for l in body if re.match(r"pid: \d+, tid: \d+, name: ", l)]
        print("##### THREADS " + " | ".join(re.sub(r"pid: \d+, tid: (\d+), name: (.*?)  >>>.*", r"\1 \2", l) for l in names)[:5000], flush=True)
    print(f"##### END {n}", flush=True)
    first = [l.split(": ", 1)[-1] for l in text.splitlines() if re.search(r"signal \d+|Abort message|FATAL EXCEPTION|#0[0-4] ", l)]
    notes.append(f"{what}: " + " / ".join(x.strip()[:170] for x in first[:7]))


def process():
    """The app's process. pidof says nothing now and then with the app alive (Android 8): asked again."""
    for _ in range(5):
        now = shell(f"pidof {PKG}").strip()
        if now.isdigit():
            return now
        time.sleep(0.4)
    return ""


def again(minutes):
    """The same pages over and over, to catch the app stopping: which page it was on, and why."""
    import random

    run("adb", "root")
    time.sleep(3)
    run("adb", "wait-for-device")
    shell("settings put global hide_error_dialogs 1")
    run("adb", "logcat", "-G", "8M")
    shell("rm -f /data/tombstones/*")
    shell("logcat -b crash -c")
    step("start-hi", lambda: start("hi-big", True))
    chance = random.Random(os.environ.get("ROW", "x"))
    end = time.time() + minutes * 60
    pid = process()
    opened = stops = rounds = 0
    before = "signing in"
    while time.time() < end and stops < 6:
        rounds += 1
        pages = LAUNCH[:] if rounds % 2 else chance.sample(LAUNCH, len(LAUNCH))
        for path, name in pages:
            go(path, None, settle=chance.choice([0.25, 0.6, 1.0, 1.6]))
            opened += 1
            now = process()
            if now != pid:
                stops += 1
                time.sleep(2)
                stopped(stops, f"opening {name} after {before}, round {rounds}, page {opened}", pid, now)
                shell(f"am start -W -n {PKG}/.MainActivity")
                time.sleep(3)
                pid = process()
                name = "a new start"
            before = name
    notes.append(f"{rounds} rounds, {opened} pages opened, {stops} stops; anr: " + shell("ls /data/anr 2>/dev/null | wc -l").strip())
    shot("at-the-end")
    print("##### " + notes[-1], flush=True)


def crashed():
    """Whether the phone wrote down a crash since the last look."""
    return len(re.sub(r"--------- beginning of \w+|\s", "", shell("logcat -d -b crash"))) > 40


def over_and_over(minutes):
    """A fresh app, signed in, then every page once with its picture: over and over, as in the run where it stopped."""
    run("adb", "root")
    time.sleep(3)
    run("adb", "wait-for-device")
    shell("settings put global hide_error_dialogs 1")
    run("adb", "logcat", "-G", "8M")
    shell("rm -f /data/tombstones/*")
    shell("logcat -b crash -c")
    end = time.time() + minutes * 60
    rounds = opened = stops = 0
    while time.time() < end and stops < 5:
        rounds += 1
        shell("logcat -b main -b system -c")
        step(f"start-{rounds}", lambda: start("first", True))
        pid, before, began = process(), "signing in", time.time()
        for path, name in [("", "")] + LAUNCH + LAUNCH[5:6]:
            if name:
                go(path, f"first-{name}")
                opened += 1
            if crashed() or not pid:
                stops += 1
                time.sleep(2)
                stopped(stops, f"opening {name or 'the app'} after {before}, round {rounds}, {int(time.time() - began)} s after signing in", pid, process())
                break
            before = name or before
    notes.append(f"{rounds} fresh starts, {opened} pages opened, {stops} stops; anr: " + shell("ls /data/anr 2>/dev/null | wc -l").strip())
    print("##### " + notes[-1], flush=True)


def storm(minutes, strict):
    """The app started from nothing, then three of its pages: over and over. With `strict`, memory the app has given
    back is overwritten at once, so whatever still uses it stops the app there and then, not one day by bad luck."""
    import random
    run("adb", "root")
    time.sleep(3)
    run("adb", "wait-for-device")
    shell("settings put global hide_error_dialogs 1")
    run("adb", "logcat", "-G", "8M")
    step("start", lambda: start("storm", True))
    if strict:
        shell(f"setprop wrap.{PKG} LIBC_DEBUG_MALLOC_OPTIONS=fill_on_free")
    shell("rm -f /data/tombstones/*")
    shell("logcat -b crash -c")
    end = time.time() + minutes * 60
    starts = opened = stops = 0
    watched = None
    while time.time() < end and stops < 25:
        starts += 1
        shell(f"am force-stop {PKG}")
        shell("logcat -b main -b system -c")
        shell(f"am start -W -n {PKG}/.MainActivity")
        time.sleep(2.2 if strict else 1.2)
        pid, at = process(), "the start"
        if watched is None:
            watched = shell("logcat -d | grep -i 'malloc debug enabled' | tail -1").strip()
            print(f"##### CHECK: strict={strict}, the phone says: {watched[:200] or 'nothing'}", flush=True)
        if not crashed():
            for path, name in random.sample(LAUNCH, 3):
                shell(f"am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'huevistaapartner://{path}' {PKG}")
                time.sleep(random.uniform(0.3, 1.0))
                opened += 1
                at = name
                if crashed():
                    break
        if crashed():
            stops += 1
            time.sleep(1.5)
            stopped(stops, f"{at}, start {starts}", pid, process())
    shot("storm-last")
    notes.append(f"strict={strict} ({'on' if watched else 'NOT on'}): {starts} starts, {opened} pages opened, {stops} stops")
    print("##### TOTAL " + notes[-1], flush=True)


def remade(minutes):
    """Pages opened one after another while the phone's text size is changed, which makes the app's page anew with the
    app alive; memory the app has given back is overwritten at once, so whatever still uses it stops the app there."""
    import random
    chance = random.Random(os.environ.get("ROW", "x"))
    run("adb", "root")
    time.sleep(3)
    run("adb", "wait-for-device")
    shell("settings put global hide_error_dialogs 1")
    run("adb", "logcat", "-G", "8M")
    step("start", lambda: start("remade", True))
    shell(f"am force-stop {PKG}")
    shell(f"setprop wrap.{PKG} LIBC_DEBUG_MALLOC_OPTIONS=fill_on_free")
    print("##### CHECK: the setting is " + shell(f"getprop wrap.{PKG}").strip(), flush=True)
    shell("rm -f /data/tombstones/*")
    shell("logcat -b crash -c")
    end = time.time() + minutes * 60
    starts = opened = sizes = stops = on = 0
    while time.time() < end and stops < 12:
        starts += 1
        shell(f"am force-stop {PKG}")
        shell("logcat -b main -b system -c")
        shell("settings put system font_scale 1.0")
        shell(f"am start -W -n {PKG}/.MainActivity")
        time.sleep(3.5)
        pid, at = process(), "the start"
        on += shell(f"grep -c libc_malloc_debug /proc/{pid}/maps").strip() not in ("", "0")
        for path, name in chance.sample(LAUNCH, 7):
            if crashed():
                break
            if chance.random() < 0.6:
                size = chance.choice(["1.0", "1.15", "1.3"])
                shell(f"settings put system font_scale {size}")
                sizes += 1
                at = f"text size {size}"
                time.sleep(chance.choice([0.1, 0.5, 1.5]))
                if crashed():
                    break
            shell(f"am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'huevistaapartner://{path}' {PKG}")
            time.sleep(chance.uniform(0.4, 1.2))
            opened += 1
            at = f"{name} after {at}"[:200]
        now = process()
        if crashed() or now != pid:
            stops += 1
            time.sleep(1.5)
            stopped(stops, f"{at}, start {starts}", pid, now)
    shot("remade-last")
    shell("settings put system font_scale 1.0")
    notes.append(f"remade: the memory check was on in {on} of {starts} starts; {opened} pages opened, text size set {sizes} times, {stops} stops")
    print("##### TOTAL " + notes[-1], flush=True)


def small():
    """An old, short phone: 720 by 1280."""
    shell("wm size 720x1280")
    shell("wm density 320")
    time.sleep(2)


def big():
    shell("wm size reset")
    shell("wm density reset")
    time.sleep(2)


PDF = 'text="colour-board.pdf"'


def read_out(what):
    """Waits for the board's QR to be found in the PDF."""
    began = time.time()
    while time.time() - began < 30:
        if box(tree(), tid("claim-go")):
            notes.append(f"{what}: the QR was found in about {time.time() - began:.0f} s")
            return
        time.sleep(0.5)
    notes.append(f"{what}: the QR was NOT found")


def pdf(tag):
    """The board as a PDF, through Android's own file picker, read by the reader in its WebView."""
    run("adb", "push", "scripts/board-reader/fixtures/colour-board.pdf", "/sdcard/Download/colour-board.pdf")
    shell("am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/colour-board.pdf")
    go("painter/upload-board")
    tap(tid("upload-choose"), wait=3)
    shot(f"{tag}-picker")
    tap(PDF, 10, wait=0.5)
    read_out("PDF chosen in the app")
    shot(f"{tag}-pdf-read")


def pdf_sent(tag, closed):
    """The board as a customer sends it: a PDF tapped in another app and opened with this one."""
    how = "closed" if closed else "running"
    if closed:
        shell(f"am force-stop {PKG}")
    shell("am force-stop com.google.android.documentsui")
    shell("am start -W -n com.google.android.documentsui/com.android.documentsui.files.FilesActivity")
    time.sleep(2.5)
    shot(f"{tag}-files-{how}")
    tap(PDF, 10, wait=2.5)
    shot(f"{tag}-open-with-{how}")
    if box(tree(), 'text="HueVistaa Partner"'):
        tap('text="HueVistaa Partner"', 6, wait=1.2)
    if box(tree(), 'text="Just once"'):
        tap('text="Just once"', 6, wait=0.5)
    read_out(f"PDF sent, the app {how}")
    shot(f"{tag}-sent-{how}")


def scanner(tag):
    shell(f"pm grant {PKG} android.permission.CAMERA")
    go("painter/scan", f"{tag}-scan", 4)


def keyboard(tag):
    """Each field low on a page, with the keyboard up: is it still in view, and its button?"""
    for path, field, name in (
        ("painter/nearby", "nearby-pincode", "nearby"),
        ("painter/card", "card-name", "card-name"),
        ("painter/card", "card-address", "card-address"),
        ("painter/type-code", "type-code-field", "type-code"),
    ):
        def one(p=path, f=field, n=name):
            go(p)
            for _ in range(6):
                if tall(f) > 60:
                    break
                shell("input swipe 350 900 350 500 300")
                time.sleep(0.8)
            tap(tid(f), 6, wait=1.8)
            left = tall(f)
            if left < 60:
                notes.append(f"{tag}-{n}: only {left} px of the field in view over the keyboard")
            shot(f"{tag}-keys-{n}")
            shell("input keyevent 4")
            time.sleep(0.6)
        step(f"{tag}-keys-{name}", one)
    for path, name in (("edit-name", "edit-name"), ("mobile-number", "mobile")):
        step(f"{tag}-{name}", lambda p=path, n=name: go(p, f"{tag}-keys-{n}", 2.6))


def sheet(tag, path, opener, field):
    """A sheet with a field in it: does it stand on the keyboard?"""
    go(path)
    for _ in range(8):
        if tall(opener) > 60:
            break
        shell("input swipe 350 1500 350 900 300")
        time.sleep(0.8)
    tap(tid(opener), 6, wait=2.4)
    there(tid(field), 8)
    left = tall(field)
    shot(tag)
    if left < 60:
        notes.append(f"{tag}: only {left} px of the field in view over the keyboard")
    shell("input keyevent 4")
    shell("input keyevent 4")
    time.sleep(0.6)


def middle():
    """The phone most painters carry: 720 by 1600."""
    shell("wm size 720x1600")
    shell("wm density 320")
    time.sleep(2)


def narrow():
    """A phone 320 wide: an old small one, or a newer one with Android's display size set larger."""
    shell("wm size 720x1280")
    shell("wm density 360")
    time.sleep(2)


def narrowly():
    pages = [
        ("painter", "home"),
        ("painter/rewards", "rewards"),
        ("painter/vouchers", "vouchers"),
        ("painter/voucher/r1", "voucher"),
        ("painter/reward/VOUCHER_500", "reward"),
        ("painter/nearby", "nearby"),
        ("painter/profile", "me"),
        ("painter/card", "card"),
        ("painter/points", "points"),
        (f"painter/claim/{TOKEN}", "claim"),
        ("painter/upload-board", "upload"),
        ("painter/points-rules", "rules"),
    ]
    books = [
        ("painter", "work-home"),
        ("painter/work/estimates", "estimates"),
        ("painter/work/estimates/e2", "estimate"),
        ("painter/work/team", "team"),
        ("painter/work/sites/s1", "site"),
        ("painter/work/shops", "shops"),
        ("painter/work/shops/k1", "khata"),
    ]
    narrow()
    step("code", lambda: start_by_code("hi-narrow-by-code", True))
    keyboard("hi-narrow")
    for lang in ("en", "hi"):
        server("launch=1&books=0")
        step(f"start-{lang}", lambda l=lang: start(f"{l}-narrow", l == "hi"))
        tour(f"{lang}-narrow", pages)
        step(f"landed-{lang}", lambda l=lang: landed(f"{l}-narrow"))
        server("launch=0&books=1")
        shell(f"am force-stop {PKG}")
        tour(f"{lang}-narrow", books, True)
        step(f"khata-{lang}", lambda l=lang: scrolled(f"{l}-narrow", "painter/work/shops/k1", "khata", 2, "360 1000 360 350"))
    # The phone most painters carry, with its text set larger.
    middle()
    shell("settings put system font_scale 1.3")
    time.sleep(2)
    shell(f"am force-stop {PKG}")
    tour("hi-large", books, True)
    server("launch=1&books=0")
    shell(f"am force-stop {PKG}")
    tour("hi-large", pages[:7], True)
    # The hardest there is: a small phone with the largest text.
    narrow()
    time.sleep(1)
    shell(f"am force-stop {PKG}")
    tour("hi-least", [pages[0], pages[3], pages[5], pages[7]], True)
    step("landed-least", lambda: landed("hi-least"))
    server("launch=0&books=1")
    shell(f"am force-stop {PKG}")
    tour("hi-least", books[1:4] + books[6:], True)
    step("least-en", lambda: start("en-least", False))
    tour("en-least", books[1:4] + books[6:])
    shell("settings put system font_scale 1.0")
    # An old phone, 360 by 640.
    server("launch=1&books=0")
    small()
    shell(f"am force-stop {PKG}")
    tour("en-small", pages[:1], True)
    step("landed-small-en", lambda: landed("en-small"))
    big()


def largely():
    """The phone's larger text sizes, which Android 14 and later draw by tables of their own."""
    pages = [
        ("painter", "home"),
        ("painter/nearby", "nearby"),
        ("painter/rewards", "rewards"),
        ("painter/voucher/r1", "voucher"),
        (f"painter/claim/{TOKEN}", "claim"),
        ("painter/upload-board", "upload"),
        ("painter/card", "card"),
        ("painter/profile", "me"),
        ("painter/points-rules", "rules"),
    ]
    books = [
        ("painter", "work-home"),
        ("painter/work/team", "team"),
        ("painter/work/estimates/e2", "estimate"),
        ("painter/work/shops/k1", "khata"),
    ]
    middle()
    server("launch=1&books=0")
    step("start-hi", lambda: start("hi-100", True))
    for size, name, some in (("1.0", "100", 3), ("1.15", "115", 4), ("1.3", "130", 9), ("1.5", "150", 9), ("2.0", "200", 9)):
        shell(f"settings put system font_scale {size}")
        time.sleep(2)
        shell(f"am force-stop {PKG}")
        tour(f"hi-{name}", pages[:some], True)
        if some > 4:
            step(f"landed-{name}", lambda n=name: landed(f"hi-{n}"))
    server("launch=0&books=1")
    shell(f"am force-stop {PKG}")
    tour("hi-200", books, True)
    server("launch=1&books=0")
    step("start-en", lambda: start("en-200", False))
    tour("en-200", pages)
    step("landed-en", lambda: landed("en-200"))
    shell("settings put system font_scale 1.0")
    big()


def unknown(tag, hindi):
    """A number no account holds, with little room: what shows at once, and the second way on under it."""
    fresh(tag, hindi)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.2)
    shell("input text 9000000000")
    time.sleep(0.8)
    tap(tid("phone-send"))
    there(tid("no-account-painter"), 12)
    time.sleep(1.4)
    if tall("no-account") < 40:
        notes.append(f"{tag}: the notice is out of sight")
    shot(f"{tag}-says")
    shell("input swipe 360 700 360 300 400")
    time.sleep(1)
    shot(f"{tag}-end")


def last():
    """The last code: the forms with the least room, the boards paid with the sale, and the words about points."""
    def board(who):
        return "painter/claim/" + who + "A" * (27 - len(who))
    said = [(board("sold"), "sold"), (board("mine"), "mine"), (board("back"), "back"), (board("taken"), "taken"), ("painter/points", "points"), ("painter/points-rules", "rules")]
    forms = [("painter/type-code", "type-code"), ("edit-name", "edit-name"), ("mobile-number", "mobile"), ("delete-account", "delete")]
    up = "360 1000 360 350"
    server("launch=1&books=0")
    narrow()
    for lang in ("en", "hi"):
        step(f"start-{lang}", lambda l=lang: start(f"{l}-narrow", l == "hi"))
        tour(f"{lang}-narrow", said)
        step(f"rules-{lang}", lambda l=lang: scrolled(f"{l}-narrow", "painter/points-rules", "rules", 3, up))
        step(f"points-{lang}", lambda l=lang: scrolled(f"{l}-narrow", "painter/points", "points", 1, up))
    shell("settings put system font_scale 1.3")
    time.sleep(2)
    for lang in ("en", "hi"):
        step(f"unknown-{lang}", lambda l=lang: unknown(f"{l}-least-nobody", l == "hi"))
        step(f"code-{lang}", lambda l=lang: start_by_code(f"{l}-least-by-code", l == "hi"))
        step(f"least-{lang}", lambda l=lang: start(f"{l}-least", l == "hi"))
        tour(f"{lang}-least", said + forms)
        step(f"least-rules-{lang}", lambda l=lang: scrolled(f"{l}-least", "painter/points-rules", "rules", 3, up))
    server("launch=0&books=1")
    shell(f"am force-stop {PKG}")
    tour("hi-least", [("painter/work/shops/k1", "khata"), ("painter/work/estimates/e2", "estimate")], True)
    step("least-shops-en", lambda: start("en-least-again", False))
    tour("en-least", [("painter/work/shops/k1", "khata")])
    server("launch=1&books=0")
    middle()
    for size, name, lang in (("1.5", "150", "en"), ("2.0", "200", "hi")):
        shell(f"settings put system font_scale {size}")
        time.sleep(2)
        step(f"start-{name}", lambda l=lang, n=name: start(f"{l}-{n}", l == "hi"))
        tour(f"{lang}-{name}", [("painter", "home"), said[0]] + said[4:] + forms)
        step(f"landed-{name}", lambda l=lang, n=name: landed(f"{l}-{n}"))
    shell("settings put system font_scale 1.0")
    big()


def wrong_code(tag):
    """A code that isn't one of ours: does what the page says about it show?"""
    go("painter/type-code", settle=2.6)
    shell("input text hello")
    time.sleep(0.8)
    shot(f"{tag}-typed")
    tap(tid("type-code-check"))
    time.sleep(1.2)
    shot(f"{tag}-refused")


def typed():
    """Type the code, a number without an account, and three buttons of a shop's page, with less and less room."""
    code = [("painter/type-code", "type-code")]
    khata = [("painter/work/shops/k1", "khata")]
    for size, name, how, langs in (("1.0", "narrow", narrow, ("en", "hi")), ("1.3", "least", narrow, ("en", "hi")), ("1.0", "small", small, ("hi",)), ("1.3", "small-130", small, ("en",)), ("2.0", "200", middle, ("hi",)), ("1.0", "big", big, ("en",))):
        shell("settings put system font_scale 1.0")
        how()
        shell(f"settings put system font_scale {size}")
        time.sleep(2)
        for lang in langs:
            tag = f"{lang}-{name}"
            server("launch=1&books=0")
            if name in ("narrow", "least"):
                step(f"{tag}-nobody", lambda t=tag, l=lang: unknown(f"{t}-nobody", l == "hi"))
            step(f"{tag}-start", lambda t=tag, l=lang: start(t, l == "hi"))
            tour(tag, code)
            step(f"{tag}-wrong", lambda t=tag: wrong_code(t))
            server("launch=0&books=1")
            shell(f"am force-stop {PKG}")
            tour(tag, khata, True)
    shell("settings put system font_scale 1.0")
    server("launch=1&books=0")
    big()


def seen_whole(tag, name, least):
    """Whether what the page answered is in view: its height on the screen, in dp, and a picture."""
    time.sleep(1.6)
    dense = int(re.findall(r"(\d+)", shell("wm density"))[-1]) / 160
    dp = tall(name) / dense
    notes.append(f"{tag}: {name} {dp:.0f} dp in view" + ("" if dp >= least else "  <<<<<< TOO LITTLE"))
    shot(tag)


def keys_up():
    return "mInputShown=true" in shell("dumpsys input_method")


def next_field(tag, name, least=30):
    """The keyboard goes and another field is tapped: does it stay in view over the keyboard that comes back?"""
    if keys_up():
        shell("input keyevent 4")
        time.sleep(1.6)
    shot(f"{tag}-closed")
    w, h = (int(n) for n in re.findall(r"(\d+)x(\d+)", shell("wm size"))[-1])
    # What isn't on the screen is looked for by hand: above first, then below.
    for a, b in ((0.35, 0.55), (0.35, 0.55), (0.55, 0.35), (0.55, 0.35), (0.55, 0.35)):
        if tall(name) >= 60:
            break
        shell(f"input swipe {w // 2} {int(h * a)} {w // 2} {int(h * b)} 300")
        time.sleep(0.9)
    if tall(name) < 40:
        notes.append(f"{tag}: {name} isn't on the screen with the keyboard gone; not tapped")
        return
    tap(tid(name), wait=2.4)
    dense = int(re.findall(r"(\d+)", shell("wm density"))[-1]) / 160
    dp = tall(name) / dense
    notes.append(f"{tag}: {name} {dp:.0f} dp in view, keyboard {'up' if keys_up() else 'NOT up'}" + ("" if dp >= least else "  <<<<<< TOO LITTLE"))
    shot(tag)


def by_email(password):
    go("email", settle=1.5)
    tap(tid("email-input"))
    shell("input text ramesh@example.com")
    time.sleep(0.8)
    shell("input keyevent 66")
    time.sleep(0.8)
    shell(f"input text {password}")
    time.sleep(1.0)
    # The button, not the keyboard's own key: that one would close the keyboard.
    tap(tid("email-submit"), wait=0)


def no_email(tag, hindi):
    """An email that can't be one: at every press of the button the cursor goes to it, and its keyboard comes back."""
    fresh(tag, hindi)
    go("email", settle=1.5)
    tap(tid("email-input"))
    shell("input text ramesh@")
    time.sleep(0.8)
    shell("input keyevent 66")
    time.sleep(0.8)
    shell("input text wrongone")
    time.sleep(1.0)
    for n in (1, 2, 3):
        if n == 2 and tall("password-input") > 40:
            tap(tid("password-input"), wait=1.0)
        if n == 3 and keys_up():
            shell("input keyevent 4")
            time.sleep(1.6)
        tap(tid("email-submit"), wait=0.6)
        seen_whole(f"{tag}-email-{n}", "email-input", 30)
        notes.append(f"{tag}-email-{n}: keyboard {'up' if keys_up() else 'NOT up'}")


def wrong_password(tag, hindi):
    fresh(tag, hindi)
    by_email("wrongone")
    seen_whole(f"{tag}-password", "email-error", 44)
    # What is typed next is typed where it can be seen.
    shell("input text x")
    time.sleep(0.8)
    seen_whole(f"{tag}-password-again", "password-input", 30)
    next_field(f"{tag}-email-next", "email-input")
    next_field(f"{tag}-password-next", "password-input")
    # The page moved by hand first: from then on it no longer looks after the message.
    w, h = (int(n) for n in re.findall(r"(\d+)x(\d+)", shell("wm size"))[-1])
    shell(f"input swipe {w // 2} {int(h * 0.32)} {w // 2} {int(h * 0.24)} 300")
    time.sleep(0.9)
    shot(f"{tag}-by-hand")
    next_field(f"{tag}-email-by-hand", "email-input")
    # And a field that has the focus already: only its keyboard comes back.
    next_field(f"{tag}-email-again", "email-input")


def answers(tag, hindi):
    """Every answer that could come up under the keyboard or away from the button."""
    step(f"{tag}-not-an-email", lambda: no_email(tag, hindi))
    step(f"{tag}-wrong", lambda: wrong_password(tag, hindi))

    def no_account():
        go("phone", settle=1.5)
        tap(tid("phone-input"))
        shell("input text 9000000000")
        time.sleep(0.8)
        tap(tid("phone-send"), wait=0)
        there(tid("no-account-painter"), 12)
        seen_whole(f"{tag}-nobody", "no-account", 60)

    step(f"{tag}-nobody", no_account)
    server("launch=1&books=0&refuse=0")

    def sign_in():
        fresh(tag, hindi)
        by_email("correcthorse")
        time.sleep(4)
        if box(tree(), tid("email-submit")):
            notes.append(f"{tag}: NOT signed in")
            shot(f"FAILED-{tag}-signin")

    step(f"{tag}-start", sign_in)
    step(f"{tag}-code", lambda: wrong_code(tag))

    def card():
        go("painter/card")
        bring("card-address")
        tap(tid("card-address"), wait=1.5)
        shell("input keyevent 123")
        shell("input text %s302021")
        time.sleep(0.8)
        server("refuse=1")
        tap(tid("card-save"), wait=1.5)
        seen_whole(f"{tag}-card", "card-error", 44)
        server("refuse=0")
        # Typed on without a touch, then the name, if it is there without a swipe.
        shell("input text x")
        time.sleep(1.2)
        seen_whole(f"{tag}-card-typed-on", "card-address", 30)
        next_field(f"{tag}-card-name", "card-name")

    step(f"{tag}-card", card)

    def pin(digits, name, least):
        go("painter/nearby")
        bring("nearby-pincode")
        tap(tid("nearby-pincode"), wait=1.5)
        shell("input keyevent 123")
        for _ in range(6):
            shell("input keyevent 67")
        shell(f"input text {digits}")
        time.sleep(1.5)
        seen_whole(f"{tag}-pin-{digits}", name, least)

    step(f"{tag}-pin-not", lambda: pin("999999", "nearby-pin-problem", 60))
    shell("input keyevent 4")
    step(f"{tag}-pin", lambda: pin("302012", "nearby-save", 44))


def shop_sheets(tag, hindi):
    """What failed in a sheet is said in the sheet, over the keyboard where one is up."""
    server("launch=0&books=1&refuse=0")
    fresh(tag, hindi)
    go("email", settle=1.5)
    tap(tid("email-input"))
    shell("input text shop@example.com")
    time.sleep(0.8)
    shell("input keyevent 66")
    time.sleep(0.8)
    shell("input text correcthorse")
    time.sleep(1.0)
    tap(tid("email-submit"), wait=4)

    def mark():
        go("shop/staff", settle=3)
        bring("staff-s2")
        tap(tid("staff-s2"), wait=1.5)
        server("refuse=1")
        tap(tid("mark-ABSENT"), wait=1.0)
        seen_whole(f"{tag}-mark", "mark-failed", 44)
        server("refuse=0")
        shell("input keyevent 4")

    def reply():
        go("shop/asks", settle=3)
        answer = next(iter(re.findall(r'resource-id="(answer-[^"]+)"', tree())), "answer-r1")
        bring(answer)
        tap(tid(answer), wait=2.0)
        tap(tid("answer-reply"), wait=1.5)
        shell("input text 1240")
        time.sleep(0.8)
        server("refuse=1")
        tap(tid("answer-send"), wait=1.0)
        seen_whole(f"{tag}-reply", "answer-failed", 44)
        shell("input text 5")
        time.sleep(0.8)
        seen_whole(f"{tag}-reply-again", "answer-reply", 30)
        server("refuse=0")

    step(f"{tag}-mark", mark)
    step(f"{tag}-reply", reply)
    server("refuse=0")


def keyboard_gone(tag, what, was):
    """Whether the keyboard went with the page that had the field."""
    time.sleep(2.0)
    up = keys_up()
    notes.append(f"{tag} {what}: " + ("STILL UP <<<<<<" if up else "gone") + ("" if was else " (it wasn't up before)"))
    if up:
        shot(f"UP-{tag}-{what.replace(' ', '-')}")
        shell("input keyevent 4")
        time.sleep(1.2)


def leaving():
    """Does the keyboard go when a page with a field does? The arrow back, an email sign-in, a board's code, my card."""
    for speed in ("1", "0"):
        for s in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
            shell(f"settings put global {s} {speed}")
        for n in range(1, 5):
            tag = f"{'moving' if speed == '1' else 'still'}-{n}"

            def finger(name):
                # Every other time a finger again before the button: the computer's keys take the phone out of touch mode.
                if n % 2:
                    tap(tid(name), wait=0.7)
                return keys_up()

            def back():
                fresh(tag, False)
                tap(tid("welcome-mobile"), wait=2.0)
                was = keys_up()
                tap('content-desc="Back"', wait=0)
                there(tid("welcome-email"))
                keyboard_gone(tag, "arrow back", was)

            def signs_in():
                tap(tid("welcome-email"), wait=1.0)
                tap(tid("email-input"), wait=1.0)
                shell("input text ramesh@example.com")
                time.sleep(0.6)
                tap(tid("password-input"), wait=1.0)
                shell("input text correcthorse")
                time.sleep(0.6)
                was = finger("password-input")
                tap(tid("email-submit"), wait=0)
                there(tid("painter-scan"), 20)
                keyboard_gone(tag, "signed in", was)

            def types_code():
                go("painter/type-code")
                shell(f"input text {TOKEN}")
                time.sleep(0.8)
                was = finger("type-code-field")
                tap(tid("type-code-check"), wait=0)
                there(tid("claim-go"), 20)
                keyboard_gone(tag, "code", was)

            def saves_card():
                go("painter/card")
                bring("card-address")
                tap(tid("card-address"), wait=1.2)
                shell(f"input text {n}")
                time.sleep(0.6)
                was = finger("card-address")
                tap(tid("card-save"), wait=1.0)
                for _ in range(10):
                    if not box(tree(), tid("card-save")):
                        break
                    time.sleep(0.5)
                keyboard_gone(tag, "card", was)

            for what, f in (("back", back), ("in", signs_in), ("code", types_code), ("card", saves_card)):
                step(f"{tag}-{what}", f)


def by_next_key():
    """Signing in by email as people do, over the keyboard's Next key: does the keyboard go when Home comes?"""
    middle()
    count = {}
    for n in range(25):
        kind = ("plain", "busy", "quick", "moving", "own-key")[n % 5]
        hindi = n % 2 == 1
        tag = f"{kind}-{n // 5 + 1}"

        def one():
            for s in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
                shell(f"settings put global {s} {1 if kind == 'moving' else 0}")
            fresh(tag, hindi)
            go("email", settle=1.5)
            tap(tid("email-input"))
            pause = 0.1 if kind == "quick" else 0.8
            if kind == "busy":
                shell("for i in 1 2 3 4 5 6; do (timeout 25 sh -c 'while :; do :; done' >/dev/null 2>&1 &); done")
            shell("input text ramesh@example.com")
            time.sleep(pause)
            shell("input keyevent 66")
            time.sleep(pause)
            shell("input text correcthorse")
            time.sleep(pause)
            was = keys_up()
            if kind == "own-key":
                shell("input keyevent 66")
            else:
                tap(tid("email-submit"), wait=0)
            there(tid("painter-scan"), 40)
            time.sleep(1.5)
            home = keys_up()
            if home:
                shot(f"UP-{tag}-home")
            # A letter from the computer's keys, with no box to type it in: the script did this, a person can't.
            shell("input text x")
            time.sleep(1.0)
            letter = keys_up()
            if letter and not home:
                shot(f"UP-{tag}-after-a-letter")
            said = ("wasn't up before; " if not was else "") + ("STAYED over Home" if home else "came with the letter" if letter else "gone")
            count[(kind, said)] = count.get((kind, said), 0) + 1
            if home or letter:
                notes.append(f"{tag} {'hi' if hindi else 'en'}: {said}")

        step(tag, one)
    notes.append("COUNTS " + "; ".join(f"{k}: {v} {c}" for (k, v), c in sorted(count.items())))
    for s in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
        shell(f"settings put global {s} 0")
    big()


def behind():
    """Is a page with boxes still there, behind the next one? The app's own list of its views says so."""
    middle()

    def look(what):
        whole = shell(f"dumpsys activity {PKG}/.MainActivity", timeout=40)
        views = whole[whole.find("View Hierarchy"):]
        lines = [x for x in views.splitlines() if re.search(r"EditText|ScreenStack|rnscreens\.Screen[{(]|ScreenContainer|ScreensCoordinator|TabsHost|TabScreen", x)]
        short = [re.sub(r"[\w.$]+\.(\w+)\{\w+ ", r"\1{", x).rstrip()[-110:] for x in lines]
        count = " ".join(re.findall(r"(?:Views|ViewRootImpl|Activities):\s+\d+", shell(f"dumpsys meminfo {PKG}", timeout=40)))
        boxes = sum("EditText" in x for x in lines)
        ime = shell("dumpsys input_method", timeout=40)
        served = " ".join(sorted(set(re.findall(r"m(?:Next)?ServedView=[^\n]{0,150}", ime))))
        kind = " ".join(sorted(set(re.findall(r"inputType=0x\w+", ime))))
        notes.append(f"{what}: {boxes} boxes, {count}, keyboard {'up' if keys_up() else 'down'}, {kind} | {served}")
        print(f"##### {what}\n" + "\n".join(short) + "\n" + served, flush=True)
        return boxes

    def one():
        fresh("behind", False)
        look("welcome")
        go("email", settle=1.5)
        tap(tid("email-input"))
        shell("input text ramesh@example.com")
        time.sleep(0.8)
        shell("input keyevent 66")
        time.sleep(0.8)
        shell("input text correcthorse")
        time.sleep(1.0)
        look("email")
        tap(tid("email-submit"), wait=0)
        there(tid("painter-scan"), 40)
        time.sleep(3)
        look("home")
        shell("input text x")
        time.sleep(1.2)
        look("home, a letter typed")
        shot("behind-letter")
        # Which view has the focus now, and what is on the way to it?
        whole = shell(f"dumpsys activity {PKG}/.MainActivity", timeout=40)
        views = whole[whole.find("View Hierarchy"):].splitlines()
        print("##### the views on the way to the focus\n" + "\n".join(x.rstrip()[:200] for x in views if re.search(r"\{\w+ \S+ \S*F", x))[:6000], flush=True)
        if keys_up():
            shell("input keyevent 4")
            time.sleep(1.2)
        for n in range(1, 5):
            go("painter/card", settle=2.5)
            if n == 1:
                look("card")
            shell("input keyevent 4")
            time.sleep(1.5)
            look(f"home after the card, {n}")

    step("behind", one)
    big()


def held(tag):
    """The opening screen is still there: what the app and the phone are doing."""
    pid = process()
    out = [f"##### HELD {tag}, process {pid}"]
    out.append(shell("ps -A -o PID,STAT,ETIME,TIME,NAME | grep -E 'partner|timeout|dex2oat|uiautomator'"))
    out.append(shell("top -b -n 1 -m 14 | cut -c1-150"))
    out.append(shell("dumpsys activity activities | grep -E 'ResumedActivity|Hist  *#|state=|nowVisible|reportedDrawn' | head -24"))
    out.append(shell("dumpsys window windows | grep -E 'Window #|mDrawState|mCurrentFocus' | head -40"))
    log = shell("logcat -d -v time", timeout=60).splitlines()
    mine = [x[:260] for x in log if (pid and f"({pid.rjust(5)})" in x) or re.search(r"ActivityManager|ActivityTaskManager|ActivityTaskSup|StartingSurface|Zygote|lowmemorykiller|AndroidRuntime|InstallScout|PackageManager\(|SplashScreen", x)]
    out.append("\n".join(mine[-260:]))
    if pid:
        out.append(shell(f"debuggerd -b {pid}", timeout=60)[:60000])
        shell(f"kill -3 {pid}")
        time.sleep(4)
        newest = shell("ls -t /data/anr | head -1").strip()
        whole = shell(f"cat /data/anr/{newest}", timeout=60)
        # Each thread's name and what it waits for.
        out.append(whole[:90000])
    print("\n".join(out), flush=True)


def opening():
    """How long the opening screen stays after an install, on a phone busy with other things."""
    import random

    middle()
    run("adb", "root")
    time.sleep(3)
    run("adb", "wait-for-device")
    run("adb", "logcat", "-G", "8M")
    chance = random.Random(os.environ.get("ROW", "x"))
    loops = "for i in 1 2 3 4 5 6; do (timeout 25 sh -c 'while :; do :; done' >/dev/null 2>&1 &); done"
    took = {}
    n = helds = 0
    end = time.time() + 7 * 60

    def welcome(tag):
        try:
            there(tid("welcome-email"), 60)
        except RuntimeError as e:
            shot(f"FAILED-{tag}")
            notes.append(f"{tag}: {e}")

    def one(kind, asks, tag):
        nonlocal helds
        if kind == "signed-in":
            # As it was: a sign-in on a busy phone, then the app wiped and opened again.
            go("email", settle=1.5)
            tap(tid("email-input"))
            shell(loops)
            shell("input text ramesh@example.com")
            time.sleep(0.8)
            shell("input keyevent 66")
            time.sleep(0.8)
            shell("input text correcthorse")
            time.sleep(0.8)
            tap(tid("email-submit"), wait=0)
            there(tid("painter-scan"), 60)
        elif kind == "late":
            shell(loops)
            time.sleep(chance.uniform(12, 25))
        shell("logcat -c")
        if kind == "busy":
            shell(loops)
        shell(f"pm clear {PKG}")
        time.sleep(2.5)
        t = time.time()
        shell(f"am start -n {PKG}/.MainActivity", timeout=90)
        shown = ""
        told = False
        while time.time() - t < 200:
            m = re.search(r"Displayed com\.gridstore\.huevistaa\.partner/\S+ (?:for user \d+: )?\+(\w+)", shell("logcat -d -s ActivityTaskManager:I ActivityManager:I", timeout=60))
            if m:
                shown = m.group(1)
                break
            if time.time() - t > 40 and not told:
                told = True
                helds += 1
                shot(f"HELD-{tag}")
                held(tag)
            if asks:
                shell("rm -f /sdcard/look.xml; uiautomator dump /sdcard/look.xml", timeout=25)
            time.sleep(0.7)
        took.setdefault(kind + (" asked" if asks else ""), []).append(shown or "NEVER")
        if told:
            notes.append(f"{tag}: held; {'came after ' + shown if shown else 'never came in 200 s'}")
        if not shown:
            shell("input keyevent 3")
            time.sleep(2)
            shell(f"monkey -p {PKG} -c android.intent.category.LAUNCHER 1")
            time.sleep(8)
            shot(f"HELD-{tag}-opened-again")
            notes.append(f"{tag}: opened again from the launcher: " + ("the welcome page" if box(tree(), tid("welcome-email")) else "still not there"))

    while time.time() < end and helds < 4:
        kind = ("signed-in", "late", "busy", "signed-in", "late", "busy", "calm")[n % 7]
        n += 1
        asks = n % 2 == 1
        tag = f"{kind}{'-asked' if asks else ''}-{n}"
        welcome(f"{tag}-before")
        step(tag, lambda: one(kind, asks, tag))
    notes.append(f"TOOK {n} starts; " + "; ".join(f"{k}: {' '.join(v)}" for k, v in sorted(took.items())))
    # Opened again, as every other day: the sign-in, the language and the fonts are on the phone already.
    step("start-hi", lambda: start("hi-last", True))
    again_ = []

    def once_more():
        for _ in range(8):
            shell(f"am force-stop {PKG}")
            time.sleep(2.5)
            shell("logcat -c")
            t = time.time()
            shell(f"am start -n {PKG}/.MainActivity", timeout=90)
            m = None
            while time.time() - t < 60 and not m:
                m = re.search(r"Displayed com\.gridstore\.huevistaa\.partner/\S+ (?:for user \d+: )?\+(\w+)", shell("logcat -d -s ActivityTaskManager:I ActivityManager:I", timeout=60))
                time.sleep(0.7)
            again_.append(m.group(1) if m else "NEVER")
        there(tid("painter-scan"), 40)
        shot("home-hi-last")

    step("once-more", once_more)
    notes.append("OPENED AGAIN, signed in: " + " ".join(again_))

    def broken_keys():
        """The phone can't read the sign-in it kept: the first page opens, and a new sign-in works and is kept."""
        kept = f"/data/data/{PKG}/shared_prefs/SecureStore.xml"
        shell(f"am force-stop {PKG}")
        time.sleep(2.5)
        shell(f"sed -i 's/;aes&quot;/;xyz\\&quot;/g' {kept}")
        spoilt = shell(f"grep -o xyz {kept} | wc -l").strip()
        shell(f"am start -n {PKG}/.MainActivity", timeout=90)
        t = time.time()
        there(tid("welcome-email"), 40)
        notes.append(f"KEYS SPOILT in {spoilt} places: the first page came after about {time.time() - t:.0f} s")
        shot("keys-spoilt")
        go("email", settle=1.5)
        tap(tid("email-input"))
        shell("input text ramesh@example.com")
        time.sleep(0.8)
        shell("input keyevent 66")
        time.sleep(0.8)
        shell("input text correcthorse")
        time.sleep(0.8)
        tap(tid("email-submit"), wait=0)
        there(tid("painter-scan"), 40)
        shell(f"am force-stop {PKG}")
        time.sleep(2.5)
        shell(f"am start -n {PKG}/.MainActivity", timeout=90)
        there(tid("painter-scan"), 40)
        notes.append("KEYS: signed in again, and still signed in at the next start")

    step("broken-keys", broken_keys)
    for path, name in (("painter/rewards", "rewards"), ("painter/customers", "customers"), ("painter/me", "me"), ("painter/card", "card")):
        step(name, lambda path=path, name=name: go(path, f"last-{name}", settle=3.0))
    big()


def replies(some):
    sizes = {
        "a": (("1.0", "narrow", narrow, ("en",)), ("1.3", "least", narrow, ("hi",))),
        "b": (("1.0", "small", small, ("en",)), ("1.0", "middle", middle, ("hi",)), ("2.0", "200", middle, ("en",))),
    }
    for size, name, how, langs in sizes[some]:
        shell("settings put system font_scale 1.0")
        how()
        shell(f"settings put system font_scale {size}")
        time.sleep(2)
        for lang in langs:
            server("launch=1&books=0&refuse=0")
            answers(f"{lang}-{name}", lang == "hi")
            if name in ("narrow", "middle"):
                step(f"{lang}-{name}-shop", lambda l=lang, n=name: shop_sheets(f"{l}-{n}-shop", l == "hi"))
    shell("settings put system font_scale 1.0")
    big()


def offline(tag):
    shell("svc wifi disable; svc data disable")
    time.sleep(3)
    shell(f"am force-stop {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    time.sleep(6)
    shot(f"{tag}-offline")
    go("painter/rewards", f"{tag}-offline-rewards", 4)
    go(f"painter/claim/{TOKEN}", f"{tag}-offline-claim", 4)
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


def seen(what=None):
    """What the app has asked the server to change, in order."""
    all_ = json.loads(urllib.request.urlopen("http://127.0.0.1:8099/__seen", timeout=5).read())
    return [x for x in all_ if what is None or x["what"] == what]


def came(what, n, timeout=25):
    """Waits for the nth ask of a kind to reach the server, and notes it as it came."""
    began = time.time()
    while time.time() - began < timeout:
        got = seen(what)
        if len(got) >= n:
            notes.append(f"{what} #{n} after {time.time() - began:.0f} s: {json.dumps(got[n - 1], ensure_ascii=False)[:420]}")
            return True
        time.sleep(0.7)
    notes.append(f"{what} #{n}: NEVER came")
    return False


def first(xml, *wants):
    return next((w for w in wants if box(xml, w)), None)


def words(xml):
    """What a screen of another app says, to see where it stands."""
    said = re.findall(r'(?:text|content-desc)="([^"]+)"', xml)
    return " | ".join(dict.fromkeys(said))[:500]


def bring(name, times=10):
    """Scrolls the app's page until a thing is in view, clear of the page's foot, on a screen of any size."""
    w, h = (int(n) for n in re.findall(r"(\d+)x(\d+)", shell("wm size"))[-1])
    for _ in range(times):
        b = box(tree(), name if "=" in name else tid(name))
        if b and b[3] - b[1] > 60 and b[3] < h * 0.75:
            return
        shell(f"input swipe {w // 2} {int(h * 0.6)} {w // 2} {int(h * 0.36)} 300")
        time.sleep(0.8)


PHOTO = "POST /api/painters/me/photo"


def choose_photo(tag):
    run("adb", "push", ".github/look/portrait.jpg", "/sdcard/Pictures/portrait.jpg")
    shell("am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/portrait.jpg")
    shell("content call --uri content://media --method scan_volume --arg external_primary")
    time.sleep(2)
    go("painter/card")
    bring("card-choose-photo")
    tap(tid("card-choose-photo"), wait=5)
    shot(f"{tag}-picker")
    xml = tree()
    notes.append("the picker says: " + words(xml))
    want = first(xml, 'content-desc="Photo taken', "Photo taken", 'text="portrait.jpg"', "portrait")
    if want:
        tap(want, wait=2)
    else:  # the first square in its grid
        for m in re.finditer(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml):
            x1, y1, x2, y2 = map(int, m.groups())
            if y1 > 300 and 200 <= x2 - x1 <= 560 and abs((x2 - x1) - (y2 - y1)) < 40:
                shell(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
                notes.append(f"tapped the picture at {x1},{y1}")
                break
        time.sleep(2)
    shot(f"{tag}-picked")
    more = first(tree(), 'text="Done"', 'text="Add"', 'text="Select"', 'text="OPEN"', 'text="Open"', 'text="SELECT"')
    if more:
        tap(more, wait=1)
    came(PHOTO, len(seen(PHOTO)) or 1)
    time.sleep(1.5)
    shot(f"{tag}-chosen")


def take_photo(tag, closed=False):
    before = len(seen(PHOTO))
    go("painter/card")
    bring("card-take-photo")
    tap(tid("card-take-photo"), wait=3)
    allow = first(tree(), "While using the app", 'text="Allow"', 'text="ALLOW"')
    if allow:
        shot(f"{tag}-asks")
        tap(allow, wait=4)
    for _ in range(5):  # the camera app's own first questions
        ask = first(tree(), 'text="Next"', 'text="NEXT"', 'text="Skip"', 'text="Got it"', 'text="GOT IT"', 'text="No thanks"', "t allow", 'text="DENY"', 'text="Deny"')
        if not ask:
            break
        tap(ask, wait=2)
    xml = tree()
    shot(f"{tag}-camera")
    notes.append(f"{tag} camera: {words(xml)} ids {' '.join(sorted(set(re.findall(r'resource-id=.com.android.camera2:id/([a-z_]+)', xml))))[:300]}")
    if closed:
        shell(f"am kill {PKG}")
        time.sleep(1.5)
        notes.append(f"{tag}: the app is " + ("still running" if shell(f"pidof {PKG}").strip() else "closed by the phone"))
    tap(first(xml, "id/shutter_button", 'content-desc="Shutter"', 'content-desc="Take photo"') or "id/shutter_button", wait=4)
    shot(f"{tag}-camera-taken")
    xml = tree()
    tap(first(xml, "id/done_button", 'content-desc="Done"') or "id/done_button", wait=3)
    if closed:
        time.sleep(5)
        shot(f"{tag}-app-back")
        go("painter/card", settle=3)
    came(PHOTO, before + 1)
    time.sleep(1.5)
    shot(f"{tag}-sent")


def voucher(tag):
    go("painter/reward/VOUCHER_500")
    tap(tid("reward-redeem"), wait=1.5)
    shot(f"{tag}-sure")
    tap(tid("redeem-sheet-confirm"), wait=2.5)
    came("POST /api/painter/rewards/redeem", 1)
    shot(f"{tag}-voucher")
    bring("voucher-copy", 3)
    tap(tid("voucher-copy"), wait=0.7)
    shot(f"{tag}-copied")


def save_card(tag):
    go("painter/card")
    bring("card-name")
    tap(tid("card-name"), wait=1.5)
    shell("input keyevent 123")
    shell("input text %sMistry")
    shell("input keyevent 4")
    time.sleep(1)
    bring("card-address")
    tap(tid("card-address"), wait=1.5)
    shell("input keyevent 123")
    shell("input text %s302021")
    shell("input keyevent 4")
    time.sleep(1)
    shot(f"{tag}-typed")
    tap(tid("card-save"), wait=2)
    came("PATCH /api/auth/profile", 1)
    came("PUT /api/painters/me", 1)
    shot(f"{tag}-saved")


def pincode(tag):
    go("painter/nearby")
    listing = "PUT /api/painters/me/listing"
    tap(tid("nearby-switch"), wait=2)
    came(listing, 1)
    shot(f"{tag}-switch")
    bring("nearby-pincode")
    tap(tid("nearby-pincode"), wait=1.5)
    shell("input keyevent 123")
    for _ in range(6):
        shell("input keyevent 67")
    shell("input text 302021")
    time.sleep(2.5)
    shot(f"{tag}-typed")
    if box(tree(), tid("nearby-save")):
        tap(tid("nearby-save"), wait=2)
        came(listing, 2)
    shot(f"{tag}-saved")


def out_of_the_app(tag):
    """The pages of the website the app opens, and back."""
    go("painter/profile")
    bring("settings-terms")
    tap(tid("settings-terms"), wait=8)
    shot(f"{tag}-website")
    notes.append("in front now: " + shell("dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'").strip()[:160])
    shell("input keyevent 4")
    time.sleep(2)
    notes.append("after Back: " + ("the app, where it was" if box(tree(), tid("settings-terms")) else words(tree())))


def language(tag):
    go("painter/profile")
    bring('="हिन्दी')
    tap('="हिन्दी', wait=1.5)
    shot(f"{tag}-hindi")


def sign_out(tag):
    go("painter/profile")
    bring("settings-sign-out", 12)
    tap(tid("settings-sign-out"), wait=1.5)
    shot(f"{tag}-sure")
    tap(tid("sign-out-sheet-confirm"), wait=3)
    came("POST /api/auth/logout", 1)
    there(tid("welcome-email"), 10)
    shot(f"{tag}-out")


def delete_account(tag):
    start(f"{tag}-in", False)
    go("delete-account")
    shot(f"{tag}-page")
    bring("delete-understand", 6)
    tap(tid("delete-understand"), wait=1)
    shot(f"{tag}-ticked")
    tap(tid("delete-confirm"), wait=2)
    came("DELETE /api/auth/account", 1)
    there(tid("welcome-email"), 10)
    shot(f"{tag}-gone")
    shell(f"am force-stop {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    notes.append("opened again after deleting: " + ("the first page" if there(tid("welcome-email"), 15) else "?"))


def copies(when):
    """What the app has left in its own cache: no photo and no board may stay there once used."""
    found = shell(f"su 0 find /data/data/{PKG}/cache -type f").split()
    files = [f.split("/cache/")[-1] for f in found if "/cache/" in f]
    pictures = [f for f in files if re.match(r"(ImagePicker|ImageManipulator|DocumentPicker)/", f)]
    kept = [f for f in files if f.startswith("image_manager_disk_cache/") and not f.endswith("journal")]
    notes.append(f"{when}: {len(files)} files in the cache, copies {pictures[:6]}, pictures kept by the phone {len(kept)}" + ("" if files else " " + " ".join(found)[:160]))


REDEEM = "POST /api/painter/rewards/redeem"


def weak(tag):
    """A weak signal: answers that begin and never end, then one lost on its way back as a voucher is bought."""
    server("stall=1")
    shell(f"am force-stop {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    began = time.time()
    for at in (3, 10, 24, 47):
        time.sleep(max(0, began + at - time.time()))
        shot(f"{tag}-{at:02d}s")
    server("stall=0")
    notes.append(f"{tag}: after 47 s the page " + ("says it took too long" if "That took too long" in tree() else "says: " + words(tree())))
    tap('text="Try again"', 6, wait=3)
    shot(f"{tag}-again")
    notes.append(f"{tag}: after Try again, " + ("the points are there" if "1,250" in tree() else "NO points"))

    before = len(seen(REDEEM))
    server("cut=1")
    go("painter/reward/VOUCHER_500")
    tap(tid("reward-redeem"), wait=1.5)
    tap(tid("redeem-sheet-confirm"), wait=4)
    shot(f"{tag}-lost")
    notes.append(f"{tag}: the answer lost, it says: " + words(tree()))
    server("cut=0")
    tap(tid("redeem-sheet-confirm"), wait=3)
    shot(f"{tag}-voucher")
    asked = [json.loads(x["body"]).get("requestKey") for x in seen(REDEEM)[before:]]
    notes.append(f"{tag}: asked {len(asked)} times with {len(set(asked))} key(s)")

    server("hang=1")
    go(f"painter/claim/{TOKEN}")
    tap(tid("claim-go"), wait=0)
    pressed = time.time()
    for at in (3, 9, 36):
        time.sleep(max(0, pressed + at - time.time()))
        shot(f"{tag}-press-{at:02d}s")
    server("hang=0")
    notes.append(f"{tag}: a press nobody answered, it says: " + words(tree()))


def looks(tag):
    """What was changed since the last look: the strip behind the clock, a ticket's dots in the dark, the scanner's words."""
    small()
    for path, name in (("painter", "home"), ("painter/profile", "me"), ("painter/card", "card"), ("painter/rewards", "rewards")):
        step(f"{tag}-{name}", lambda p=path, n=name: scrolled(f"{tag}-small", p, n, 1, "360 950 360 450"))
    big()
    shell("cmd uimode night yes")
    time.sleep(2)
    go("painter/rewards", f"{tag}-dark-rewards")
    go("painter/voucher/r1", f"{tag}-dark-voucher")
    shell("cmd uimode night no")
    time.sleep(1)
    shell(f"pm grant {PKG} android.permission.CAMERA")
    go("painter/scan", f"{tag}-scan", 4)


def first_page(tag):
    small()
    shell("input swipe 360 700 360 350 500")
    time.sleep(1.2)
    shot(f"{tag}-welcome-2")
    big()


CARD = "card-take-photo"


def portrait():
    """A photo among the phone's own, and known to it: Android 11 takes its time."""
    run("adb", "push", ".github/look/portrait.jpg", "/sdcard/Pictures/portrait.jpg")
    shell("am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/portrait.jpg")
    shell("content call --uri content://media --method scan_volume --arg external_primary")
    for _ in range(20):
        if "portrait" in shell("content query --uri content://media/external/images/media --projection _data"):
            return
        time.sleep(1)
    notes.append("the phone never listed the photo")


def close_app(tag, how):
    """What a phone does behind the camera: closes the app, or only its page."""
    if how == "page":
        shell("wm density 420")  # a change its page isn't made for: Android makes the page anew
    if how == "app":
        shell(f"am kill {PKG}")
    time.sleep(1.5)
    notes.append(f"{tag}: behind the camera the app is " + ("there" if shell(f"pidof {PKG}").strip() else "closed"))


def back_in_app(tag, before, comes):
    """Nothing is touched from here: where does the app open, and does the photo arrive?"""
    for at in (2, 5):
        time.sleep(at - (2 if at > 2 else 0))
        shot(f"{tag}-back-{at}s")
    if comes:
        came(PHOTO, before + 1)
        time.sleep(1.5)
    xml = tree()
    notes.append(f"{tag}: it is on " + ("the card" if box(xml, tid(CARD)) else "ANOTHER page") + "; photos sent since " + str(len(seen(PHOTO)) - before))
    shot(f"{tag}-end")
    if not comes:
        notes.append(f"{tag}: it says " + words(xml)[:420])


def questions(refuse=None):
    """The phone's own questions: yes to this app's, but for the one refused, and no to the camera app's."""
    for _ in range(7):
        xml = tree()
        said = words(xml)
        if "HueVistaa Partner" in said and ("Allow" in said or "allow" in said) and not box(xml, tid(CARD)):
            no = refuse and refuse in said
            notes.append(("refused: " if no else "allowed: ") + said[:120])
            tap(first(xml, 'text="DENY"', 'text="Deny"', "t allow") if no else first(xml, "While using the app", 'text="Allow"', 'text="ALLOW"'), wait=2)
            continue
        ask = first(xml, 'text="Next"', 'text="NEXT"', 'text="Skip"', 'text="Got it"', 'text="GOT IT"', 'text="No thanks"', "t allow", 'text="DENY"', 'text="Deny"')
        if not ask:
            return
        tap(ask, wait=2)


def refused(tag, what):
    """The camera not allowed: what the card says, and where its button goes."""
    go("painter/card")
    bring(CARD)
    tap(tid(CARD), wait=3)
    questions(what)
    time.sleep(1)
    there(tid("card-camera-off"), 15)
    shot(f"{tag}-says")
    tap(tid("card-open-settings"), wait=3)
    notes.append(f"{tag}: the button opens " + words(tree())[:260])
    shot(f"{tag}-settings")
    shell("input keyevent 4")
    time.sleep(2)
    notes.append(f"{tag}: back on " + ("the card" if box(tree(), tid(CARD)) else "ANOTHER page"))


def camera(tag, how, cancel=False):
    before = len(seen(PHOTO))
    go("painter/card")
    bring(CARD)
    tap(tid(CARD), wait=4)
    questions()
    xml = tree()
    notes.append(f"{tag}: one press, and there is " + ("the card still" if box(xml, tid(CARD)) else "the camera"))
    if how:
        close_app(tag, how)
    if cancel:
        shell("input keyevent 4")
    else:
        knob = first(tree(), "id/shutter_button", 'content-desc="Shutter"', 'content-desc="Take photo"')
        if knob:
            tap(knob, wait=4)
        else:
            notes.append(f"{tag}: no shutter in: " + words(tree())[:160])
            shell("input keyevent 27")
            time.sleep(4)
        shot(f"{tag}-taken")
        yes = first(tree(), "id/done_button", 'content-desc="Done"')
        if yes:
            tap(yes, wait=0)
        else:
            notes.append(f"{tag}: no tick in: " + words(tree())[:160])
            shell("input tap 540 1880")
    back_in_app(tag, before, not cancel)
    shell("wm density reset")
    time.sleep(1)
    copies(tag)


def library(tag, how):
    before = len(seen(PHOTO))
    go("painter/card")
    bring("card-choose-photo")
    tap(tid("card-choose-photo"), wait=5)
    xml = tree()
    opened = not box(xml, tid("card-choose-photo")) and not box(xml, tid("painter-avatar"))
    notes.append(f"{tag}: one press, and there is " + ("the phone's photos" if opened else "THE APP STILL: " + words(xml)[:300]))
    shot(f"{tag}-pressed")
    if how:
        close_app(tag, how)
        xml = tree()
    shot(f"{tag}-picker")
    nodes = [re.sub(r' (index|checkable|checked|focused|scrollable|password|NAF|package|text)="[^"]*"', "", n) for n in re.findall(r"<node [^>]*[Pp](?:ortrait|hoto taken)[^>]*>", xml)]
    notes.append(f"{tag} list: " + " ## ".join(nodes)[:620])
    for way in range(4):
        b = first(xml, 'content-desc="Photo taken', "Photo taken", "portrait")
        if not b:
            break
        x1, y1, x2, y2 = box(xml, b)
        x, y = (x1 + x2) // 2, (y1 + y2) // 2
        if way == 0:
            shell(f"input tap {x} {y}")
        elif way == 1:
            shell(f"input tap {x1 + (x2 - x1) // 4} {y1 + (y2 - y1) * 3 // 4}")
        elif way == 2:
            shell(f"input swipe {x} {y} {x} {y} 90")
        else:
            shell("input keyevent 61 61 61 20 66")
        time.sleep(3)
        xml = tree()
        more = first(xml, 'text="Done"', 'text="Add"', 'text="Select"', 'text="OPEN"', 'text="Open"', 'text="SELECT"')
        if more:
            tap(more, wait=1)
            xml = tree()
        if not first(xml, "Photo taken", "portrait"):
            notes.append(f"{tag}: chosen the way {way}")
            break
    back_in_app(tag, before, how != "app")
    copies(tag)


def resized(tag):
    """The phone's text size changed with the app open, as somebody does who can't read it: Android makes the app's page anew."""
    shell(f"pm grant {PKG} android.permission.CAMERA")
    running = lambda: shell(f"pidof {PKG}").strip()  # noqa: E731
    for path, name in (("painter", "home"), ("painter/scan", "scan"), ("painter/upload-board", "board"), ("painter/card", "card")):
        go(path, settle=3)
        was = running()
        shell("settings put system font_scale 1.15")
        time.sleep(4)
        shot(f"{tag}-{name}-larger")
        notes.append(f"{tag}-{name}, larger: " + ("the same app" if was and was == running() else "ANOTHER app") + ", " + words(tree())[:150])
        shell("settings put system font_scale 1.0")
        time.sleep(4)
        shot(f"{tag}-{name}-as-before")
    go("painter/scan", f"{tag}-scan-after", 4)
    step(f"{tag}-library", lambda: library(f"{tag}-library", None))
    shell("settings put system font_scale 1.15")
    time.sleep(4)
    step(f"{tag}-camera", lambda: camera(f"{tag}-camera", None))
    step(f"{tag}-library-again", lambda: library(f"{tag}-library-again", None))
    shell("settings put system font_scale 1.0")
    time.sleep(3)
    go("painter", f"{tag}-end")


def twice(tag):
    """The text size changed twice with the app open, then a photo with the app closed behind the camera, then another app and back."""
    shell(f"pm grant {PKG} android.permission.CAMERA")
    go("painter/card", settle=3)
    for size in ("1.15", "1.0"):
        shell(f"settings put system font_scale {size}")
        time.sleep(4)
    camera(tag, "app")
    was = shell(f"pidof {PKG}").strip()
    shell("input keyevent 3")
    time.sleep(2)
    shell(f"am start -n {PKG}/.MainActivity")
    time.sleep(4)
    now = shell(f"pidof {PKG}").strip()
    notes.append(f"{tag}: another app and back, and it is " + ("the same app" if was and was == now else f"ANOTHER app, {was} then {now}") + ": " + words(tree())[:200])
    shot(f"{tag}-again")


def twice_only():
    server("launch=1&books=0&photo=0&listed=1&certified=1&empty=0&store=0")
    portrait()
    start("tw", False)
    step("twice", lambda: twice("tw"))
    step("twice-more", lambda: twice("tw2"))


def resized_only():
    server("launch=1&books=0&photo=0&listed=1&certified=1&empty=0&store=0")
    portrait()
    start("rs", False)
    resized("rs")


def photos():
    """The painter's photo, with the app left alone, closed behind the camera, and with only its page closed."""
    server("launch=1&books=0&photo=0&listed=1&certified=1&empty=0&store=0")
    portrait()
    start("ph", False)
    old = int(shell("getprop ro.build.version.sdk").strip() or 99) < 29
    step("refused", lambda: refused("ph-refused", "files" if old else "HueVistaa"))
    step("camera", lambda: camera("ph-camera", None))
    step("library", lambda: library("ph-library", None))
    step("camera-page", lambda: camera("ph-camera-page", "page"))
    step("camera-after", lambda: camera("ph-camera-after", None))
    step("library-page", lambda: library("ph-library-page", "page"))
    step("library-after", lambda: library("ph-library-after", None))
    step("camera-app", lambda: camera("ph-camera-app", "app"))
    step("camera-app-cancel", lambda: camera("ph-camera-app-cancel", "app", cancel=True))
    # Opened again later, there is nothing left to go back to.
    shell(f"am force-stop {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    time.sleep(6)
    notes.append("opened again: " + ("Home" if box(tree(), tid("painter-avatar")) else "ANOTHER page"))
    shot("ph-opened-again")
    step("resized", lambda: resized("rs"))
    step("twice", lambda: twice("tw"))


def feet(tag):
    """The phone's own buttons under each kind of page: a sheet, the scanner, and in the dark."""
    go("painter/profile")
    bring("settings-sign-out")
    tap(tid("settings-sign-out"), wait=1.5)
    shot(f"{tag}-sheet")
    shell("input keyevent 4")
    time.sleep(1)
    go("painter/scan", f"{tag}-scan", 4)
    # The phone goes dark with the app open, and light again, and nobody touches the app.
    go("painter/points-rules")
    shell("cmd uimode night yes")
    time.sleep(3)
    shot(f"{tag}-went-dark")
    shell("cmd uimode night no")
    time.sleep(3)
    shot(f"{tag}-went-light")
    shell("cmd uimode night yes")
    time.sleep(2)
    for path, name in (("painter", "home"), ("painter/card", "card"), ("painter/points-rules", "rules")):
        go(path, f"{tag}-dark-{name}")
    go("painter/profile")
    bring("settings-sign-out")
    tap(tid("settings-sign-out"), wait=1.5)
    shot(f"{tag}-dark-sheet")
    shell("input keyevent 4")
    # Opened from nothing on a phone that is dark already.
    shell(f"am force-stop {PKG}")
    shell(f"am start -W -n {PKG}/.MainActivity")
    time.sleep(6)
    shot(f"{tag}-dark-opened")
    shell("cmd uimode night no")
    time.sleep(2)
    go("painter", f"{tag}-light-again")


def doing():
    """Every button that changes something, pressed on a phone, and what reached the server."""
    server("launch=1&books=0&photo=0&listed=1&certified=1&empty=0&store=0")
    start("do", False)
    step("photo-chosen", lambda: choose_photo("do-photo"))
    copies("after a photo was chosen and sent")
    step("photo-taken", lambda: take_photo("do-camera"))
    copies("after one was taken and sent")
    step("photo-left", lambda: take_photo("do-camera-closed", closed=True))
    copies("after one was taken with the app closed")
    step("voucher", lambda: voucher("do-voucher"))
    step("weak", lambda: weak("do-weak"))
    step("no-signal", lambda: offline("do-off"))
    step("card", lambda: save_card("do-card"))
    step("pincode", lambda: pincode("do-pin"))
    step("website", lambda: out_of_the_app("do-web"))
    step("language", lambda: language("do-language"))
    step("board", lambda: pdf("do-board"))
    step("looks", lambda: looks("do"))
    copies("before signing out")
    step("sign-out", lambda: sign_out("do-sign-out"))
    time.sleep(2)
    copies("after signing out")
    step("delete", lambda: delete_account("do-delete"))
    copies("after deleting the account")
    step("first-page", lambda: first_page("do-small"))


def places(xml):
    """Everything with words on the screen, and where the phone says it is."""
    said = []
    for m in re.finditer(r"<node [^>]*>", xml):
        n = m.group(0)
        words_ = re.search(r'text="([^"]+)"', n) or re.search(r'content-desc="([^"]+)"', n)
        if words_ and PKG in n:
            where = re.search(r'bounds="([^"]+)"', n).group(1)
            said.append(words_.group(1)[:24] + " " + where + ("*" if 'clickable="true"' in n else ""))
    return " | ".join(said)


def change(tag, by_link):
    """The mobile number's page: does a press on Change number arrive?"""
    if by_link:
        go("mobile-number", settle=4)
    else:
        go("painter/profile", settle=3)
        tap('text="Mobile number"', wait=3)
    xml = tree()
    shot(f"{tag}-0-page")
    notes.append(f"{tag}: the page: {places(xml)}")
    notes.append(f"{tag}: focus " + " ".join(shell("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'").split())[:300])
    for i in range(1, 4):
        b = box(xml, 'text="Change number"')
        if not b:
            notes.append(f"{tag}: press {i}: no such button: {places(xml)[:400]}")
            break
        x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
        shell(f"input tap {x} {y}")
        time.sleep(0.5)
        shot(f"{tag}-{i}-soon")
        time.sleep(1.5)
        xml = tree()
        there_ = box(xml, 'text="New number"')
        notes.append(f"{tag}: press {i} at {x},{y}: " + ("the field is there" if there_ else "NOTHING, " + places(xml)[:500]))
        shot(f"{tag}-{i}-then")
        if there_:
            break


def number():
    for who, begin in (("mail", lambda: start("mail", False)), ("code", lambda: start_by_code("code", False))):
        step(f"{who}-in", begin)
        for way, by_link in (("link", True), ("me", False), ("again", True)):
            step(f"{who}-{way}", lambda w=who, y=way, l=by_link: change(f"{w}-{y}", l))


def windows_at(x, y):
    """The windows that a press at this place could go to, topmost first, as the phone's own input service lists them."""
    out = []
    for line in shell("dumpsys input", timeout=60).splitlines():
        m = re.match(r"\s+(\d+): name='?([^',]+)", line)
        region = re.search(r"touchableRegion=((?:\[-?\d+,-?\d+\]\[-?\d+,-?\d+\]\|?)+)", line)
        if not m or not region:
            continue
        for a, b, c, d in re.findall(r"\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]", region.group(1)):
            if int(a) <= x < int(c) and int(b) <= y < int(d):
                out.append((m.group(2)[-60:], region.group(1)[:60], "visible" if re.search(r"visible=true", line) else "invisible" if "visible=" in line else "", line.strip()[:700]))
                break
    return out


def keyboard_says():
    t = shell("dumpsys input_method", timeout=60)
    return " ".join(re.findall(r"(?:mInputShown|mShowRequested|mImeWindowVis|mWindowVisible|mDecorViewVisible|mIsInputViewShown)=\w+", t))[:300]


def pressed(keys):
    """The first press on the first page: does it lead on every time, and who gets it when it doesn't?"""
    run("adb", "root")
    time.sleep(3)
    run("adb", "wait-for-device")
    run("adb", "logcat", "-G", "8M")
    kinds = ("up, at once", "away, at once", "up, resized, at once", "up, later", "installed anew", "up, at once", "away, resized, at once")
    tally = {}
    end = time.time() + 60 * 9
    small_now = False
    middle()
    step("begin", lambda: (fresh("begin", False), tap(tid("welcome-email")), there(tid("email-input"), 40)))
    n = 0
    while time.time() < end and sum(v.count("LOST") for v in tally.values()) < 6:
        kind = kinds[n % len(kinds)]
        n += 1

        def one():
            nonlocal small_now
            # From wherever the last one ended: the page with a box in it, and the keyboard up or away.
            if not box(tree(), tid("email-input")):
                go("email", settle=1.5)
            tap(tid("email-input"))
            if "away" in kind:
                shell("input keyevent 4")
                time.sleep(1.2)
            was = keys_up()
            if "resized" in kind:
                small_now = not small_now
                (small if small_now else middle)()
            shell("logcat -c; logcat -b events -c")
            if kind == "installed anew":
                run("adb", "uninstall", PKG, timeout=90)
                run("adb", "install", "app-release.apk", timeout=240)
            else:
                shell(f"pm clear {PKG}")
            if "later" in kind:
                time.sleep(4)
            t0 = time.time()
            shell(f"am start -W -n {PKG}/.MainActivity", timeout=90)
            there(tid("welcome-email"), 60)
            time.sleep(1)
            x1, y1, x2, y2 = there(tid("welcome-email"))
            x, y = (x1 + x2) // 2, (y1 + y2) // 2
            before = windows_at(x, y)
            says = keyboard_says()
            t = time.time() - t0
            shell(f"input tap {x} {y}")
            try:
                there(tid("email-input"), 9)
                tally.setdefault(kind, []).append("ok")
                if before and PKG not in before[0][0]:
                    notes.append(f"{n} {kind}: ok, though on top there was {before[0][:3]}")
                return
            except RuntimeError:
                pass
            tally.setdefault(kind, []).append("LOST")
            shot(f"LOST-{n}")
            print(f"##### LOST {n}: {kind}; the keyboard was {'up' if was else 'away'}; pressed at {x},{y} after {t:.1f} s", flush=True)
            print("on top of that place, before the press:", *[b[3] for b in before], sep="\n   ")
            print("on top of that place, now:", *[b[3] for b in windows_at(x, y)], sep="\n   ")
            print("keyboard before:", says, "\nkeyboard now:", keyboard_says())
            print("who got presses:", shell("logcat -d -b events -s input_interaction:* input_focus:* input_cancel:* | tail -12"))
            print(shell("logcat -d | grep -E 'ReactNativeJS|InputDispatcher|InputReader|InputMethod|Destroy timeout|Killing|died|Start proc.*huevistaa' | tail -40"))
            view = shell(f"dumpsys activity {PKG}/.MainActivity", timeout=60)
            print("fragments:", *re.findall(r"#\d+: Screen\w*\{[^\n]*", view)[:12], sep="\n   ")
            # Pressed again, as anybody would.
            shell(f"input tap {x} {y}")
            try:
                there(tid("email-input"), 9)
                again = "a second press works"
            except RuntimeError:
                tap(tid("welcome-language"))
                time.sleep(1.5)
                top = "the button at the top works" if "HueVistaa" in tree() and box(tree(), 'text="English"') else "nor does the button at the top"
                shot(f"LOST-{n}-twice")
                again = f"a second press doesn't work either, {top}"
            notes.append(f"{n} {kind}: LOST; keyboard was {'up' if was else 'away'}; on top there: {[b[:3] for b in before[:2]]}; {says[:120]}; {again}")

        step(f"press-{n}", one)
    notes.append(f"PRESSED {n}; " + "; ".join(f"{k}: {v.count('ok')} ok, {v.count('LOST')} lost" for k, v in sorted(tally.items())))
    if keys:
        step("keys", spoilt)


def spoilt():
    """The sign-in the phone kept can't be read: with the file still the app's own, and with it made anew by somebody else."""
    kept = f"/data/data/{PKG}/shared_prefs/SecureStore.xml"
    middle()

    def signed_in(what):
        go("email", settle=1.5)
        tap(tid("email-input"))
        shell("input text ramesh@example.com")
        time.sleep(0.8)
        shell("input keyevent 66")
        time.sleep(0.8)
        shell("input text correcthorse")
        time.sleep(0.8)
        tap(tid("email-submit"), wait=0)
        there(tid("painter-scan"), 60)
        time.sleep(1)

    def opened():
        shell(f"am force-stop {PKG}")
        time.sleep(2.5)
        shell(f"am start -n {PKG}/.MainActivity", timeout=90)
        end = time.time() + 40
        while time.time() < end:
            xml = tree()
            if box(xml, tid("painter-scan")):
                return "signed in"
            if box(xml, tid("welcome-email")):
                return "signed out"
            time.sleep(0.5)
        return "neither"

    shell(f"pm clear {PKG}")
    time.sleep(2.5)
    shell(f"am start -W -n {PKG}/.MainActivity", timeout=90)
    there(tid("welcome-email"), 60)
    signed_in("first")
    for how, spoil in (
        ("the file still the app's own", f"sed 's/;aes&quot;/;xyz\\&quot;/g' {kept} > /data/local/tmp/s.xml; cat /data/local/tmp/s.xml > {kept}"),
        ("the file made anew by root", f"sed -i 's/;aes&quot;/;xyz\\&quot;/g' {kept}"),
    ):
        said = [f"at the next start {opened()}"]
        shell(f"am force-stop {PKG}")
        time.sleep(2.5)
        print(shell(f"ls -lZn {kept}"))
        shell(spoil)
        said.append(f"spoilt in {shell(f'grep -o xyz {kept} | wc -l').strip()} places")
        owner = shell(f"ls -lZn {kept}").strip()
        said.append(owner[:110])
        said.append(f"then {opened()}")
        shell("logcat -c")
        signed_in(how)
        print("after signing in again:", shell(f"ls -lZn {kept}"), shell("logcat -d | grep -i -E 'SharedPref|SecureStore|avc: .*huevistaa|avc: .*shared_prefs' | tail -12"))
        said.append(f"signed in again, and at the next start {opened()}")
        notes.append(f"KEYS, {how}: " + "; ".join(said))


EVERY = [
    ("painter", "home"), ("painter/rewards", "rewards"), ("painter/scan", "scan"), ("painter/nearby", "customers"), ("painter/profile", "me"),
    ("painter/points", "points"), ("painter/vouchers", "vouchers"), ("painter/voucher/r1", "voucher"), ("painter/reward/VOUCHER_500", "reward"),
    ("painter/points-rules", "rules"), ("painter/type-code", "type-code"), ("painter/upload-board", "upload"), ("painter/card", "card"), ("painter/reviews", "reviews"),
    ("edit-name", "name"), ("mobile-number", "number"), ("delete-account", "delete"),
    ("painter/work/estimates", "estimates"), ("painter/work/estimates/e2", "estimate"), ("painter/work/team", "team"), ("painter/work/sites", "sites"), ("painter/work/sites/s1", "site"), ("painter/work/shops", "shops"), ("painter/work/shops/k1", "khata"),
]


def nodes_of(xml):
    out = []
    for m in re.finditer(r"<node [^>]*>", xml):
        n = m.group(0)
        out.append({k: v for k, v in re.findall(r'([-\w]+)="([^"]*)"', n)})
    return out


def who(n):
    return n.get("resource-id") or n.get("text") or n.get("content-desc") or n.get("class", "").split(".")[-1]


def where():
    """Does every part of a page have a place, as a screen reader and Google's robot are told it?"""
    run("adb", "root")
    time.sleep(3)
    run("adb", "wait-for-device")
    server("launch=0&books=1")
    for size, how, density in (("middle", middle, 2.0), ("small", small, 2.0), ("narrow", narrow, 2.25), ("big", big, 2.75)):
        def one():
            how()
            shell(f"pm clear {PKG}")
            time.sleep(2.5)
            shell(f"am start -W -n {PKG}/.MainActivity", timeout=90)
            there(tid("welcome-email"), 60)
            for wait in (0, 2, 5):
                time.sleep(wait)
                nodes = nodes_of(tree())
                none = [f"{i}:{who(n)[:30]}" for i, n in enumerate(nodes) if n.get("bounds") == "[0,0][0,0]"]
                notes.append(f"{size} +{wait} s: {len(nodes)} parts, without a place: {none}")
            print(f"##### PARTS {size}", flush=True)
            for i, n in enumerate(nodes):
                print(f"{i:3} {n.get('bounds'):24} {n.get('class', '').split('.')[-1]:18} {'press' if n.get('clickable') == 'true' else '     '} {n.get('resource-id', '')[:26]:26} {(n.get('text') or n.get('content-desc') or '')[:50]}")
            # A finger where the button is drawn: under the one for the mobile number.
            mobile = box(tree(), tid("welcome-mobile"))
            if mobile and mobile[3]:
                x, y = (mobile[0] + mobile[2]) // 2, int(mobile[3] + 31 * density)
                shell(f"input tap {x} {y}")
                try:
                    there(tid("email-input"), 10)
                    notes.append(f"{size}: a finger at {x},{y} opens the email page")
                except RuntimeError:
                    notes.append(f"{size}: a finger at {x},{y} opens NOTHING")
                    shot(f"NOTHING-{size}")
            else:
                notes.append(f"{size}: the button for the mobile number has no place either: {mobile}")

        step(size, one)
    middle()
    step("in", lambda: (go("email", settle=2), tap(tid("email-input")), shell("input text ramesh@example.com"), time.sleep(0.8), shell("input keyevent 66"), time.sleep(0.8), shell("input text correcthorse"), time.sleep(0.8), tap(tid("email-submit"), wait=0), there(tid("painter-scan"), 60)))
    bad = []
    for path, name in EVERY:
        def page():
            go(path, settle=2.6)
            nodes = nodes_of(tree())
            none = [f"{i}/{len(nodes)}:{who(n)[:30]}" for i, n in enumerate(nodes) if n.get("bounds") == "[0,0][0,0]"]
            mute = [n.get("bounds") for n in nodes if n.get("clickable") == "true" and not n.get("text") and not n.get("content-desc") and n.get("package") == PKG]
            if none or mute:
                bad.append(f"{name}: {('no place ' + ' '.join(none)) if none else ''}{(' no words ' + ' '.join(mute[:6])) if mute else ''}")
        step(name, page)
    notes.append(f"EVERY PAGE, {len(EVERY)} of them: " + ("; ".join(bad) or "each part has a place, and whatever is pressed has words"))


def main(plan):
    if plan == "number":
        number()
        return report()
    if plan == "store":
        store()
        return report()
    if plan == "scan":
        step("scan", scanning)
        return report()
    if plan == "doing":
        step("doing", doing)
        return report()
    if plan == "photos":
        step("photos", photos)
        return report()
    if plan == "twice":
        step("twice", twice_only)
        return report()
    if plan == "resized":
        step("resized", resized_only)
        return report()
    if plan == "code":
        server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0")
        step("texted", lambda: texted("en-code", False))
        step("nobody", lambda: nobody("hi-nobody", True))
        return report()
    if plan == "code-before":
        server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0")
        step("texted", lambda: texted("en-code", False))
        return report()
    server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0")
    if plan == "large":
        largely()
        return report()
    if plan == "typed":
        typed()
        return report()
    if plan == "leave":
        leaving()
        return report()
    if plan == "nextkey":
        by_next_key()
        return report()
    if plan == "behind":
        behind()
        return report()
    if plan == "where":
        where()
        return report()
    if plan in ("press", "press-keys"):
        server("launch=0&books=1")
        pressed(plan == "press-keys")
        return report()
    if plan == "opening":
        opening()
        return report()
    if plan in ("repliesa", "repliesb"):
        replies(plan[-1])
        return report()
    if plan == "last":
        last()
        return report()
    if plan == "narrow":
        narrowly()
        return report()
    if plan == "remade":
        remade(12)
        return report()
    if plan in ("storm", "strict"):
        storm(17, plan == "strict")
        return report()
    if plan == "first":
        over_and_over(20)
        return report()
    if plan == "forms":
        for size, name in ((big, "big"), (middle, "mid"), (small, "small")):
            size()
            step(f"{name}-code", lambda n=name: start_by_code(f"hi-{n}-by-code", True))
            keyboard(f"hi-{name}")
            step(f"{name}-email-en", lambda n=name: start(f"en-{n}", False))
            step(f"{name}-landed", lambda n=name: landed(f"en-{n}"))
        big()
        return report()
    if plan == "rest":
        step("start-hi", lambda: start("hi-big", True))
        server("launch=0&books=1")
        shell(f"am force-stop {PKG}")
        tour("hi-big", WORK, True)
        # Large text, as an older painter sets it.
        shell("settings put system font_scale 1.3")
        time.sleep(2)
        server("launch=1&books=0")
        shell(f"am force-stop {PKG}")
        tour("hi-large-text", LAUNCH, True)
        shell("settings put system font_scale 1.0")
        shell("cmd uimode night yes")
        time.sleep(2)
        tour("hi-dark", LAUNCH[:9])
        shell("cmd uimode night no")
        time.sleep(1)
        # Killed and opened again: still signed in, with nothing but the phone's secure storage to go by.
        shell(f"am force-stop {PKG}")
        shell(f"am start -W -n {PKG}/.MainActivity")
        time.sleep(4)
        shot("hi-big-reopened")
        server("sides=1")
        shell(f"am force-stop {PKG}")
        step("sheet-code", lambda: sheet("hi-big-sheet-code", "painter/profile", "switch-to-side-s", "switch-confirm"))
        server("sides=0")
        step("start-shop", lambda: start("shop-big", False, "shop@example.com"))
        tour("shop-big", [("shop", "today"), ("shop/staff", "staff"), ("shop/me", "me")])
        server("launch=0&books=1")
        shell(f"am force-stop {PKG}")
        tour("shop-books", [("shop", "today"), ("shop/staff", "staff"), ("shop/prices", "prices"), ("shop/asks", "asks")], True)
        step("sheet-reply", lambda: sheet("shop-books-sheet-reply", "shop/asks", "answer-r1", "answer-reply"))
        server("launch=1&books=0")
        step("offline", lambda: (start("en-net", False), offline("en-net")))
        step("launcher", lambda: launcher("en-net"))
        return report()
    step("start-hi", lambda: start("hi-big", True))
    tour("hi-big", LAUNCH)
    step("landed", lambda: landed("hi-big"))
    small()
    tour("hi-small", LAUNCH[:7])
    step("landed-small", lambda: landed("hi-small"))
    if plan == "day":
        big()
        for path, name, screens in (("painter", "home", 2), ("painter/rewards", "rewards", 1), ("painter/nearby", "nearby", 1), ("painter/profile", "me", 1), ("painter/card", "card", 1), ("painter/points-rules", "rules", 2), ("painter/points", "points", 1), ("delete-account", "delete", 1)):
            step(f"more-{name}", lambda p=path, n=name, s=screens: scrolled("hi-big", p, n, s))
        small()
        step("scan-ask", lambda: go("painter/scan", "hi-small-scan-ask", 3))
        step("scan-small", lambda: scanner("hi-small"))
        big()
        step("scan-big", lambda: scanner("hi-big"))
        step("pdf", lambda: pdf("hi-big"))
        step("sent-running", lambda: pdf_sent("hi-big", False))
        step("sent-closed", lambda: pdf_sent("hi-big", True))
    big()
    if plan == "words":
        step("nobody", lambda: nobody("hi-nobody", True))
    report()


def report():
    # Each crash from its first line, which says whose it was.
    whole = shell("logcat -d -b crash")
    if crashed():
        print("##### CRASHES\n" + whole[-30000:], flush=True)
    crash = "\n".join(part.strip()[:900] for part in re.split(r"FATAL EXCEPTION|(?:\*\*\* ){10,}\*\*\*", whole)[1:][:4] if part.strip())
    js = shell("logcat -d -s ReactNativeJS:* AndroidRuntime:E | tail -30")
    with open("notes.json", "w") as f:
        json.dump({"notes": notes, "crash": crash[:2600], "js": js[-1800:]}, f, ensure_ascii=False)


try:
    main(sys.argv[1])
except Exception as e:  # noqa: BLE001
    notes.append("ended early: " + "".join(traceback.format_exception(e))[-900:])
    report()
    raise
