"""Temporary. Stores the pictures as loose git objects (no branch points at them) and names them in a note."""
import base64, glob, json, os, subprocess, sys

from PIL import Image

tag = sys.argv[1]
repo = os.environ["GITHUB_REPOSITORY"]
kept = []
for p in sorted(glob.glob("pictures/*.png")):
    name = os.path.basename(p)[:-4]
    try:
        img = Image.open(p).convert("RGB")
    except Exception as e:  # noqa: BLE001
        print("skip", name, e)
        continue
    img.save("one.webp", lossless=True, method=4) if name.startswith("store-") else img.save("one.webp", quality=84, method=4)
    body = json.dumps({"encoding": "base64", "content": base64.b64encode(open("one.webp", "rb").read()).decode()})
    r = subprocess.run(["gh", "api", f"repos/{repo}/git/blobs", "--method", "POST", "--input", "-", "--jq", ".sha"], input=body.encode(), capture_output=True)
    sha = r.stdout.decode().strip()
    if len(sha) == 40:
        kept.append(f"{name}={sha}")
    else:
        print("::error::", r.stderr.decode()[:300])
for i in range(0, len(kept), 50):
    print(f"::notice title=pictures {tag} {i // 50}::{' '.join(kept[i:i + 50])}")
try:
    n = json.load(open("notes.json"))
    for k, v in n.items():
        text = (json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v).replace("%", "%25").replace("\r", "").replace("\n", "%0A")
        for part in range(0, min(max(len(text), 1), 10200), 3400):
            print(f"::notice title={k} {tag} {part // 3400}::{text[part:part + 3400] or 'none'}")
except FileNotFoundError:
    print("::error::no notes")
