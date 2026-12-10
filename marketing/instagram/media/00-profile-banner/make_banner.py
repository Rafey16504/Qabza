"""Render the Instagram profile banner: one picture across three 1080x1350 (4:5) posts.

Posted as three single-image posts and pinned, the top row of the profile reads as one image. The grid shows only the middle 3:4 of each
post, so neighbouring tiles repeat the trimmed edges and the seams line up there. Drawn here in the app's look (territory squares, a trail, a closed loop, another
player's ground); no real places. Uses headless Chrome for rendering.

Usage (repo root):
    python marketing/instagram/media/00-profile-banner/make_banner.py
"""

from __future__ import annotations

import argparse
import importlib.util
import math
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FONTS = ROOT / "node_modules/@expo-google-fonts"
CHROME = Path("C:/Program Files/Google/Chrome/Application/chrome.exe")

TILE_W, H, TILES, CELL = 1080, 1440, 3, 60
W = TILE_W * TILES
POST_H = 1350
SCALE = POST_H / H  # the picture is drawn 1440 high and shrunk to the post
SEEN_W = TILE_W * SCALE  # what the grid shows of each post (1012.5px)
BLEED = (TILE_W - SEEN_W) / 2  # trimmed by the grid on each side
BG, ROAD = "#15102B", "#251E45"
TEXT, MUTED = "#FBF3FF", "#B8AED6"
MINE, OTHERS, GOLD = "#FF2E88", "#19E3C6", "#FF8A00"

# Canvas coordinates. The trail crosses both seams, so the three posts read as one picture.
TRAIL = [(-60, 1190), (240, 1080), (470, 1210), (760, 1110), (1000, 1230), (1220, 1060), (1420, 980),
         (1700, 860), (1980, 940), (2050, 1170), (1800, 1320), (1500, 1270), (1430, 1000)]
TRAIL_ON = [(2050, 1170), (2300, 1060), (2560, 1180), (2800, 1000), (3050, 1120), (3300, 1010)]
LOOP = [(1420, 980), (1700, 860), (1980, 940), (2050, 1170), (1800, 1320), (1500, 1270)]
THEIRS = [[(2380, 1250), (2700, 1190), (3100, 1250), (3200, 1440), (2400, 1440)],
          [(2640, 880), (2960, 830), (3020, 1010), (2690, 1060)]]


def seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def near(p, pts, r):
    return any(seg_dist(p, pts[i], pts[i + 1]) <= r for i in range(len(pts) - 1))


def inside(p, poly):
    x, y, c = p[0], p[1], False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def kind(c):
    if near(c, TRAIL, 42) or near(c, TRAIL_ON, 42) or inside(c, LOOP):
        return "mine"
    return "others" if any(inside(c, p) for p in THEIRS) else "empty"


def cells():
    out = []
    for j in range(H // CELL):
        for i in range(-1, W // CELL + 1):
            x, y = i * CELL, j * CELL
            k = kind((x + CELL / 2, y + CELL / 2))
            if k == "mine":
                out.append(f'<rect x="{x+4}" y="{y+4}" width="{CELL-8}" height="{CELL-8}" rx="8" fill="{MINE}"/>')
            elif k == "others":
                out.append(f'<rect x="{x+6}" y="{y+6}" width="{CELL-12}" height="{CELL-12}" rx="7" fill="{OTHERS}" '
                           f'fill-opacity=".16" stroke="{OTHERS}" stroke-width="3"/>')
            else:
                out.append(f'<rect x="{x+4}" y="{y+4}" width="{CELL-8}" height="{CELL-8}" rx="8" fill="{ROAD}"/>')
    line = " ".join(f"{x},{y}" for x, y in TRAIL + [(1420, 980)])
    line2 = " ".join(f"{x},{y}" for x, y in TRAIL_ON)
    trails = "".join(f'<polyline points="{p}" fill="none" stroke="{TEXT}" stroke-width="5" stroke-linecap="round" '
                     f'stroke-linejoin="round" stroke-opacity=".85"/>' for p in (line, line2))
    return f'<svg class="map" viewBox="0 0 {W} {H}" width="{W}" height="{H}" overflow="visible">{"".join(out)}{trails}</svg>'


def mark(size):
    spec = importlib.util.spec_from_file_location("brand_icons", ROOT / "scripts/brand_icons.py")
    brand = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(brand)
    return brand.SVG.replace('width="1024" height="1024"', f'width="{size}" height="{size}"')


def font(family, path, weight):
    return f"@font-face{{font-family:'{family}';font-weight:{weight};src:url('{(FONTS / path).as_uri()}')}}"


CSS = (font("Big Shoulders", "big-shoulders/900Black/BigShoulders_900Black.ttf", 900)
       + font("Space Grotesk", "space-grotesk/500Medium/SpaceGrotesk_500Medium.ttf", 500)
       + font("Space Grotesk", "space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf", 700)
       + font("Nastaliq", "noto-nastaliq-urdu/700Bold/NotoNastaliqUrdu_700Bold.ttf", 700)
       + f"""
*{{box-sizing:border-box;margin:0}}
html,body{{background:{BG};overflow:hidden}}
.stage{{position:relative;width:{W}px;height:{H}px;background:{BG};color:{TEXT};font-family:'Space Grotesk'}}
.map{{position:absolute;inset:0}}
.fade{{position:absolute;inset:0 -60px;background:linear-gradient(180deg,{BG} 0,{BG}ee 38%,{BG}00 60%)}}
.bar{{position:absolute;top:0;left:-60px;right:-60px;height:14px;
  background:linear-gradient(90deg,{MINE} 0 33.3%,{GOLD} 33.3% 66.6%,{OTHERS} 66.6%)}}
.t{{position:absolute;top:150px;width:{TILE_W}px;padding:0 84px}}
.o{{color:{GOLD};font-weight:700;font-size:34px;letter-spacing:6px}}
h1{{font-family:'Big Shoulders';font-weight:900;font-size:168px;line-height:.9;text-transform:uppercase;margin:24px 0 30px}}
p{{font-size:40px;line-height:1.3;color:{MUTED};font-weight:500}}
.mid{{text-align:center;display:flex;flex-direction:column;align-items:center;top:110px}}
.word{{font-family:'Big Shoulders';font-weight:900;font-size:250px;line-height:.85;letter-spacing:6px;margin-top:6px}}
.ur{{font-family:'Nastaliq';font-size:64px;color:{MINE};line-height:1.9;margin-top:-6px}}
.tag{{color:{GOLD};font-weight:700;font-size:40px;letter-spacing:9px}}
""")

BODY = f"""
<div class="t" style="left:0">
  <div class="o">WALK · RUN · RIDE</div>
  <h1>Every<br>street<br>counts.</h1>
  <p>The ground you cover<br>on the real map becomes yours.</p>
</div>
<div class="t mid" style="left:{TILE_W}px">
  {mark(300)}
  <div class="word">QABZA</div>
  <div class="ur" lang="ur" dir="rtl">قبضہ</div>
  <div class="tag">CLAIM YOUR CITY</div>
</div>
<div class="t" style="left:{TILE_W * 2}px">
  <div class="o">COMING SOON</div>
  <h1>Hold<br>your<br>ground.</h1>
  <p>Close a loop to own the inside.<br>Others can take it back.</p>
</div>
"""


def page(left):
    """The picture, shrunk, with `left` px of it (after scaling) past the window's left edge."""
    stage = (f'<div class="stage" style="position:absolute;left:{-left}px;top:0;transform-origin:0 0;'
             f'transform:scale({SCALE})">{cells()}<div class="fade"></div><div class="bar"></div>{BODY}</div>')
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{stage}</body></html>"


def shoot(html_file, png, width):
    subprocess.run([str(CHROME), "--headless=new", "--hide-scrollbars", "--virtual-time-budget=3000",
                    f"--screenshot={png}", f"--window-size={width},{POST_H}", html_file.as_uri()],
                   check=True, capture_output=True)


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    if not CHROME.exists():
        sys.exit("Chrome not found")
    out, build = HERE / "out", HERE / "build"
    out.mkdir(exist_ok=True)
    build.mkdir(exist_ok=True)
    names = ["tile-1-left", "tile-2-middle", "tile-3-right"]
    for i, name in enumerate(names):
        f = build / f"{name}.html"
        f.write_text(page(i * SEEN_W - BLEED), encoding="utf-8")
        shoot(f, out / f"{name}.png", TILE_W)
    f = build / "banner.html"
    f.write_text(page(0), encoding="utf-8")
    shoot(f, out / "banner-preview.png", round(SEEN_W * TILES))
    print(f"3 tiles + 1 preview in {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
