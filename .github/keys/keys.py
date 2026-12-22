"""Temporary. The keyboard wherever a code is typed: there by itself, still there after a wrong code, gone after the right one."""
import sys

src = open(".github/look/look.py", encoding="utf8").read().split("\ntry:\n    main(sys.argv[1])")[0]
exec(compile(src, "look.py", "exec"))  # noqa: S102 — its steps, without its plans


def watch(seconds):
    """When the keyboard was up from now on, and when it wasn't."""
    began, said = time.time(), []
    while time.time() - began < seconds:
        up = "up" if "mInputShown=true" in shell("dumpsys input_method | grep mInputShown=") else "DOWN"
        if not said or said[-1][1] != up:
            said.append((round(time.time() - began, 1), up))
        time.sleep(0.1)
    return ", ".join(f"{up} at {at}" for at, up in said)


def says(words):
    return next((f'{k}="{words}"' for k in ("text", "content-desc") if box(tree(), f'{k}="{words}"')), None)


def press(words):
    want = says(words)
    if not want:
        raise RuntimeError(f"no button says {words}")
    tap(want)


def wrong_then_right(tag, right, field):
    notes.append(f"{tag}: opening: {watch(4)}")
    shot(f"{tag}-1-open")
    shell("input text 000000")
    notes.append(f"{tag}: a wrong code: {watch(4)}")
    shot(f"{tag}-2-wrong")
    xml = tree()
    if "Incorrect code. 4 attempts left." not in xml and "कोड गलत है। 4 बार" not in xml:
        notes.append(f"{tag}: it DOESN'T say that the code was wrong")
    n = next((m.group(0) for m in re.finditer(r"<node [^>]*>", xml) if tid(field) in m.group(0)), "")
    notes.append(f"{tag}: the field then: " + " ".join(re.findall(r'(?:text|content-desc|enabled|focused)="[^"]*"', n)))
    shell("input text 123456")
    notes.append(f"{tag}: the right code: {watch(5)}")
    shot(f"{tag}-3-right")
    if not box(tree(), right):
        notes.append(f"{tag}: after the right code, {right} ISN'T there")


def number(tag, digits, hindi=False):
    fresh(tag, hindi)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.5)
    shell(f"input text {digits}")
    time.sleep(1)
    b = there(tid("phone-send"))
    notes.append(f"{tag}: on the number's page: {watch(0.2)}")
    shell(f"input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}")


def signing_in():
    number("in", "9876543210")
    wrong_then_right("in", tid("painter-scan"), "code-input")


def change_number():
    go("mobile-number")
    press("Change number")
    time.sleep(1.5)
    shell("input text 9123456780")
    time.sleep(0.8)
    shot("number-0-typed")
    shell("input keyevent 66")
    time.sleep(0.8)
    wrong_then_right("number", tid("painter-scan"), "verify-code")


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
    wrong_then_right("sheet", tid("switch-sides"), "switch-code")
    server("sides=0")


def emailed():
    number("mail", "9000000002")
    time.sleep(2)
    there(tid("code-input"), 10)
    shell("input text 123456")
    time.sleep(1.2)
    wrong_then_right("mail", tid("switch-sides"), "email-code-input")


def nobody_there():
    number("none", "9000000001")
    there(tid("code-input"), 12)
    time.sleep(1.5)
    shell("input text 123456")
    notes.append(f"none: nobody has that number: {watch(4)}")
    shot("none-says")
    if tall("no-account-painter") < 100:
        notes.append("none: the way on is out of sight")


def short_phone(tag):
    number(tag, "9876543210", True)
    wrong_then_right(tag, tid("painter-scan"), "code-input")


server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0&sides=0")
step("in", signing_in)
step("number", change_number)
step("sheet", sheet_code)
step("mail", emailed)
step("none", nobody_there)
small()
step("short", lambda: short_phone("short"))
shell("settings put system font_scale 1.3")
time.sleep(3)
step("short-large", lambda: short_phone("short-large"))
shell("settings put system font_scale 1.0")
big()
notes.append("crash: " + (shell("logcat -b crash -d | tail -30").strip()[:1200] or "none"))
report()
