"""Temporary. The keyboard on the code's page: does it come by itself, and after a tap on the boxes?"""
import sys

src = open(".github/look/look.py", encoding="utf8").read().split("\ntry:\n    main(sys.argv[1])")[0]
exec(compile(src, "look.py", "exec"))  # noqa: S102 — its steps, without its plans


def keys():
    d = shell("dumpsys input_method")
    shown = re.search(r"mInputShown=(\w+)", d)
    served = re.search(r"mServedView=(\S+)", d)
    return (shown.group(1) if shown else "?") + (" for " + served.group(1).split(".")[-1][:40] if served else "")


def code_page(tag, way):
    """From the number to the code, the keyboard up on the way, and what it does there."""
    fresh(tag, False)
    tap(tid("welcome-mobile"))
    there(tid("phone-input"))
    time.sleep(1.5)
    shell(f"input text 987654321{way}")
    time.sleep(1)
    b = there(tid("phone-send"))
    up = keys()
    began = time.time()
    shell(f"input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}")
    said = []
    while time.time() - began < 6:
        now = keys().split(" ")[0]
        if not said or said[-1][1] != now:
            said.append((round(time.time() - began, 1), now))
        time.sleep(0.1)
    shot(f"{tag}-code")
    here = "" if box(tree(), tid("code-continue")) else ", NOT on the code's page"
    notes.append(f"{tag}: up before {up.split(' ')[0]}, then {said}{here}")


server("launch=1&books=0&photo=1&listed=1&certified=1&empty=0&store=0")
for turn in "ab":
    for way in range(6):
        step(f"way-{way}{turn}", lambda w=way, t=turn: code_page(f"way-{w}{t}", w))
print(shell("logcat -d -s ReactNativeJS:* | grep way | tail -80"))
notes.append("log: " + re.sub(r"\d\d-\d\d (\d\d:\d\d:\d\d\.\d{3}).*?ReactNativeJS: ", r"\1 ", shell("logcat -d -s ReactNativeJS:* | grep way | tail -80")).replace("\n", " / ")[:7000])
report()
