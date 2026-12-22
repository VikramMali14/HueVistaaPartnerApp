"""
Draws the partner app's icons and splash mark (npm run icons). Python 3 with Pillow.

    python3 scripts/make-icons.py [out-dir]

The shapes are the HueVistaa logo's own, read from src/lib/brand-art.ts: the H and the stroke that
crosses it. The partner app sets them on the royal of its page heads, the H in white and the stroke
in marigold, like paint going on. That tells it on a phone's home screen from the HueVistaa app (the
logo's own colours, on white) while it stays the same mark.

Outputs, in assets/images/ unless an out-dir is given:
  icon.png               1024  iOS, older Androids and the store listing; no alpha
  adaptive-icon.png      1024  Android's adaptive foreground
  adaptive-ground.png    1024  the royal behind it
  monochrome-icon.png    1024  Android 13's themed icon, which the phone tints
  splash-icon.png        1024  the whole mark, on app.json's splash colour in both themes
  favicon.png              48  the web preview's tab
"""

import re
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "src" / "lib" / "brand-art.ts"

# src/theme/hues.ts: the head of the points pages, dark corner to light, and marigold.
ROYAL = ((12, 26, 107), (26, 51, 191), (31, 79, 220))
MARIGOLD = (255, 184, 28)
WHITE = (255, 255, 255)

# On the logo's grid: the middle of the H, and how far across a canvas the grid runs.
H_CENTRE = (403.9, 129.4)
MARK_CENTRE = (405.4, 134.3)
# The H across most of a tile, the stroke running off both sides: as the HueVistaa app's icon.
TILE = 428.6
# A launcher's mask may keep as little as the middle 66 of Android's 108 dp: the H's corners sit on
# that circle, and the mask cuts the stroke as the tile's edge does.
ADAPTIVE = 654.5
# The splash shows the whole mark: 487 units wide.
SPLASH = 512.0
# The space cut round the stroke where it crosses the H, so that it reads as laid over it.
GAP = 13.0

SCALE = 4  # drawn this many times over and shrunk, for clean edges


def outlines():
    """The H's two legs, then the stroke's outline, each as a list of points."""
    block = re.search(r"export const MARK_PATHS[\s\S]*?\n\];", ART.read_text(encoding="utf8"))
    paths = re.findall(r'd: "([^"]+)"', block.group(0)) if block else []
    if len(paths) != 5:
        raise SystemExit("brand-art.ts: MARK_PATHS not as expected")
    # The stroke is three layers, one over the other; the first two hold the third's outline.
    return [flatten(d) for d in paths[:2]], [flatten(d) for d in paths[2:]]


def flatten(d):
    """The points of the first closed shape in SVG path data of M, L, C and Z, all absolute."""
    points = []
    for command, rest in re.findall(r"([MLCZ])([^MLCZ]*)", d.split("Z")[0]):
        n = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", rest)]
        if command in "ML":
            points += list(zip(n[0::2], n[1::2]))
        for i in range(0, len(n) - 5, 6) if command == "C" else ():
            (x0, y0), (x1, y1, x2, y2, x3, y3) = points[-1], n[i : i + 6]
            for step in range(1, 65):
                t = step / 64
                u = 1 - t
                points.append(
                    (
                        u**3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t**3 * x3,
                        u**3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t**3 * y3,
                    )
                )
    return points


def shapes(px, across, centre):
    """The H with the stroke's gap cut out of it, and the stroke: two masks on a `px` canvas."""
    big = px * SCALE
    k = big / across

    def place(points):
        return [((x - centre[0]) * k + big / 2, (y - centre[1]) * k + big / 2) for x, y in points]

    def mask(paths, grow=0.0):
        img = Image.new("L", (big, big), 0)
        draw = ImageDraw.Draw(img)
        for points in map(place, paths):
            draw.polygon(points, fill=255)
            if grow:
                r = grow * k
                for x, y in points:
                    draw.ellipse([x - r, y - r, x + r, y + r], fill=255)
                draw.line(points + points[:1], fill=255, width=round(2 * r))
        return img

    legs, stroke = outlines()
    cut = ImageChops.subtract(mask(legs), mask(stroke, GAP))
    return [m.resize((px, px), Image.LANCZOS) for m in (cut, mask(stroke))]


def draw(px, across, centre=H_CENTRE, *, h=WHITE, stroke=MARIGOLD, ground=None):
    img = ground.convert("RGBA") if ground else Image.new("RGBA", (px, px), WHITE + (0,))
    for m, colour in zip(shapes(px, across, centre), (h, stroke)):
        layer = Image.new("RGBA", (px, px), colour + (0,))
        layer.putalpha(m)
        img.alpha_composite(layer)
    return img


def royal(px):
    """The page heads' gradient, corner to corner."""
    n = 256
    small = Image.new("RGB", (n, n))
    dark, middle, light = ROYAL
    for y in range(n):
        for x in range(n):
            t = (x + y) / (2 * n - 2) * 2
            a, b, u = (dark, middle, t) if t < 1 else (middle, light, t - 1)
            small.putpixel((x, y), tuple(round(p + (q - p) * u) for p, q in zip(a, b)))
    return small.resize((px, px), Image.BICUBIC)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "assets" / "images"
    out.mkdir(parents=True, exist_ok=True)
    draw(1024, TILE, ground=royal(1024)).convert("RGB").save(out / "icon.png", optimize=True)
    draw(1024, ADAPTIVE).save(out / "adaptive-icon.png", optimize=True)
    royal(1024).save(out / "adaptive-ground.png", optimize=True)
    draw(1024, ADAPTIVE, stroke=WHITE).save(out / "monochrome-icon.png", optimize=True)
    draw(1024, SPLASH, MARK_CENTRE).save(out / "splash-icon.png", optimize=True)
    draw(48, TILE, ground=royal(48)).convert("RGB").save(out / "favicon.png", optimize=True)


if __name__ == "__main__":
    main()
