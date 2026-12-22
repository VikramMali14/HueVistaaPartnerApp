"""Temporary. Two plans on top of look.py's steps.

  keys.py codes   the keyboard wherever a number, an email or a code is typed, with thumbs on the phone's own keys.
  keys.py storm   the app's page made anew again and again, often before the last one has finished starting.
"""
import sys

src = open(".github/look/look.py", encoding="utf8").read().split("\ntry:\n    main(sys.argv[1])")[0]
exec(compile(src, "look.py", "exec"))  # noqa: S102 — its steps, without its plans

SDK = int(shell("getprop ro.build.version.sdk").strip() or 0)
# The number pad on a screen 1080 by 2340: where its columns and rows are, and its own send key.
COLUMNS, ROWS = ((144, 433, 721), (1619, 1783, 1947, 2113)) if SDK < 26 else ((138, 405, 672), (1730, 1867, 2003, 2141))
SEND = (972, 2113) if SDK < 26 else (939, 2128)
# The same key where letters are typed.
NEXT = (1015, 2113) if SDK < 26 else (1015, 2128)


def thumb(digits):
    """Pressed on the screen. To Android `input text` is a keyboard on a cable: it keeps its own away afterwards."""
    at = []
    for d in digits:
        n = int(d)
        at.append((COLUMNS[(n - 1) % 3], ROWS[(n - 1) // 3]) if n else (COLUMNS[1], ROWS[3]))
    shell("; ".join(f"input tap {x} {y}" for x, y in at), timeout=90)


def press_key(at):
    shell(f"input tap {at[0]} {at[1]}")


def watch(seconds):
    """When the keyboard was up from now on, and when it wasn't."""
    began, said = time.time(), []
    while time.time() - began < seconds:
        up = "up" if "mInputShown=true" in shell("dumpsys input_method | grep mInputShown=") else "DOWN"
        if not said or said[-1][1] != up:
            said.append((round(time.time() - began, 1), up))
        time.sleep(0.1)
    return ", ".join(f"{up} at {at}" for at, up in said)


def says(words, xml=None):
    """What to press for these words. On Android 11 uiautomator gives a place of 0,0 to words low on the screen."""
    xml = xml or tree()
    for k in ("content-desc", "text"):
        b = box(xml, f'{k}="{words}"')
        if b and b[2] > b[0] and b[3] > b[1]:
            return f'{k}="{words}"'
    return None


def press(words):
    want = says(words)
    if not want:
        raise RuntimeError(f"no button says {words}")
    tap(want)


def node(xml, want):
    n = next((m.group(0) for m in re.finditer(r"<node [^>]*>", xml) if want in m.group(0)), "")
    return " ".join(re.findall(r'(?:text|content-desc|enabled|focused)="[^"]*"', n)) or "ISN'T there"


def wrong_then_right(tag, right, field):
    shot(f"{tag}-1-open")
    thumb("000000")
    notes.append(f"{tag}: a wrong code: {watch(4)}")
    shot(f"{tag}-2-wrong")
    xml = tree()
    if "Incorrect code. 4 attempts left." not in xml:
        notes.append(f"{tag}: it DOESN'T say that the code was wrong")
    notes.append(f"{tag}: the field then: " + node(xml, tid(field)))
    thumb("123456")
    notes.append(f"{tag}: the right code: {watch(5)}")
    shot(f"{tag}-3-right")
    if not box(tree(), right):
        notes.append(f"{tag}: after the right code, {right} ISN'T there")


def to_number(tag):
    fresh(tag, False)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.5)
    notes.append(f"{tag}: on the number's page: {watch(0.5)}")


def signing_in():
    to_number("in")
    thumb("987654321")
    time.sleep(0.6)
    press_key(SEND)
    notes.append(f"in: sent with a digit missing: {watch(1.5)}")
    shot("in-0-missing")
    xml = tree()
    notes.append("in: a digit missing: " + ("it says so" if "Enter a 10-digit mobile number" in xml else "it says NOTHING") + ", " + node(xml, tid("phone-input")))
    # The field may have lost the keyboard to that key.
    if "mInputShown=true" not in shell("dumpsys input_method | grep mInputShown="):
        tap(tid("phone-input"), wait=1.5)
    thumb("0")
    time.sleep(0.6)
    press_key(SEND)
    notes.append(f"in: sent with the keyboard's own key: {watch(4)}")
    wrong_then_right("in", tid("painter-scan"), "code-input")


def change_number():
    go("mobile-number", settle=4)
    press("Change number")
    there('text="New number"', 8)
    time.sleep(1.5)
    notes.append(f"number: on the number's page: {watch(0.5)}")
    thumb("9123456780")
    time.sleep(0.8)
    shot("number-0-typed")
    press_key(SEND)
    notes.append(f"number: sent with the keyboard's own key: {watch(4)}")
    wrong_then_right("number", tid("painter-scan"), "verify-code")


def by_email():
    fresh("email", False)
    tap(tid("welcome-email"))
    tap(tid("email-input"), wait=1.5)
    shell("input text ramesh@example.com")
    time.sleep(0.8)
    tap(tid("email-input"), wait=1)
    press_key(NEXT)
    notes.append(f"email: on to the password: {watch(2.5)}")
    shot("email-1-password")
    notes.append("email: the password then: " + node(tree(), tid("password-input")))
    shell("input text secret123")
    time.sleep(0.8)
    tap(tid("password-input"), wait=1)
    press_key(NEXT)
    notes.append(f"email: signed in with the keyboard's own key: {watch(5)}")
    shot("email-2-in")
    if not box(tree(), tid("painter-scan")):
        notes.append("email: the home page ISN'T there")


def sheet_code():
    server("sides=1")
    go("painter/profile")
    shell(f"am force-stop {PKG}")
    go("painter/profile", settle=5)
    for _ in range(6):
        if box(tree(), tid("switch-to-side-s")):
            break
        shell("input swipe 540 1600 540 900 300")
        time.sleep(0.8)
    tap(tid("switch-to-side-s"), 6, wait=0.9)
    notes.append(f"sheet: opening: {watch(4)}")
    wrong_then_right("sheet", 'text="Sharma Paints"', "switch-code")
    server("sides=0")


def emailed():
    to_number("mail")
    thumb("9000000002")
    time.sleep(0.6)
    press_key(SEND)
    there(tid("code-input"), 10)
    time.sleep(1)
    thumb("123456")
    notes.append(f"mail: on to the emailed code: {watch(4)}")
    wrong_then_right("mail", 'text="Sharma Paints"', "email-code-input")


def crashes():
    log = shell("logcat -b crash -d")
    shell("logcat -b crash -c")
    ours = [part for part in re.split(r"FATAL EXCEPTION", log)[1:] if PKG in part[:400]]
    return f"{len(ours)} CRASHES: " + " / ".join(re.sub(r"\s+", " ", p)[:260] for p in ours[:3]) if ours else "no crash"


def storm():
    start_by_code("st", False)
    shell("logcat -b crash -c")
    running = lambda: shell(f"pidof {PKG}").strip()  # noqa: E731
    starts = lambda: int(shell('logcat -d -s ReactNativeJS:I | grep -c Running').strip() or 0)  # noqa: E731
    gaps = (0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1.0, 1.4)
    text = [f"settings put system font_scale {s}; sleep {g}" for g in gaps for s in (1.15, 1.0, 1.3, 1.0)]
    size = [f"wm density {s}; sleep {g}" for g in gaps for s in (400, "reset")]
    for name, path in (("home", "painter"), ("rewards", "painter/rewards"), ("card", "painter/card"), ("scan", "painter/scan")):
        for what, orders in (("text", text), ("size", size)):
            go(path, settle=4)
            was, before = running(), starts()
            shell("; ".join(orders), timeout=150)
            time.sleep(5)
            now = running()
            notes.append(f"{name}, {what}: page made {starts() - before} times, " + ("the same app" if was and was == now else f"ANOTHER app ({was} then {now})") + f", {crashes()}, it shows {words(tree())[:70]}")
        shot(f"st-{name}")
    # And it still does what it is told, once.
    go("painter", settle=4)
    tap(tid("painter-avatar"), wait=2)
    notes.append("the picture at the top opens: " + ("Me" if box(tree(), tid("me-photo")) else "ANOTHER page"))
    shot("st-me")
    shell("input keyevent 4")
    time.sleep(1.5)
    notes.append("Back: " + ("Home" if box(tree(), tid("painter-avatar")) else "ANOTHER page"))
    shot("st-end")


server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0&sides=0")
if sys.argv[1] == "storm":
    step("storm", storm)
    shell("settings put system font_scale 1.0")
    big()
else:
    step("in", signing_in)
    step("number", change_number)
    step("sheet", sheet_code)
    step("mail", emailed)
    step("email", by_email)
    notes.append(crashes())
report()
