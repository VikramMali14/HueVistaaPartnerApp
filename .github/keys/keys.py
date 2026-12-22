"""Temporary. The keyboard on the code's page: does it come by itself, and after a tap on the boxes?"""
import sys

src = open(".github/look/look.py", encoding="utf8").read().split("\ntry:\n    main(sys.argv[1])")[0]
exec(compile(src, "look.py", "exec"))  # noqa: S102 — its steps, without its plans


def keys():
    d = shell("dumpsys input_method")
    shown = re.search(r"mInputShown=(\w+)", d)
    served = re.search(r"mServedView=(\S+)", d)
    return (shown.group(1) if shown else "?") + (" for " + served.group(1).split(".")[-1][:40] if served else "")


def code_page(tag, first_away):
    """From the number to the code, with the keyboard left open there, or put away first."""
    fresh(tag, False)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.5)
    shell("input text 9876543210")
    time.sleep(1)
    notes.append(f"{tag}: on the number's page the keyboard is up: {keys()}")
    shot(f"{tag}-number")
    if first_away:
        shell("input keyevent 4")
        time.sleep(1)
        notes.append(f"{tag}: put away: {keys()}")
    b = there(tid("phone-send"))
    began = time.time()
    shell(f"input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}")
    said = []
    while time.time() - began < 9:
        now = keys()
        if not said or said[-1][1] != now:
            said.append((round(time.time() - began, 1), now))
        time.sleep(0.15)
    notes.append(f"{tag}: after Send code: {said}")
    shot(f"{tag}-code")
    notes.append(f"{tag}: on the code's page: " + ("yes" if box(tree(), tid("code-continue")) else "NO"))
    shell("input tap 500 850")
    time.sleep(2.5)
    notes.append(f"{tag}: after a tap on the boxes: {keys()}")
    shot(f"{tag}-tapped")
    shell("input text 12")
    time.sleep(1)
    shot(f"{tag}-typed")


server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0")
for name, away in (("open", False), ("away", True), ("open2", False)):
    step(name, lambda n=name, a=away: code_page(n, a))
report()
