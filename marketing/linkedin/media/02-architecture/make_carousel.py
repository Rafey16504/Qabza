"""Render the post 2 carousel (the thinking behind Qabza): 9 diagram slides, 1080x1350, as PNGs + one PDF.

No app screenshots and no real places: every diagram is drawn here. Uses headless Chrome for rendering.

Usage (repo root):
    python marketing/linkedin/media/02-architecture/make_carousel.py
"""

from __future__ import annotations

import argparse
import math
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FONTS = ROOT / "node_modules/@expo-google-fonts"
CHROME = Path("C:/Program Files/Google/Chrome/Application/chrome.exe")

BG, SURF, ROAD, BORDER = "#15102B", "#201A3B", "#2E2752", "#3A3263"
TEXT, MUTED = "#FBF3FF", "#B8AED6"
MINE, OTHERS, GOLD, GREEN, DANGER = "#FF2E88", "#19E3C6", "#FF8A00", "#5BE37D", "#FF6B5B"
TOTAL = 9


def seg_dist(p, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)


def near(p, pts, r):
    return any(seg_dist(p, pts[i], pts[i + 1]) <= r for i in range(len(pts) - 1))


def inside(p, poly):
    x, y, c = p[0], p[1], False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def pl(pts):
    return " ".join(f"{x:.0f},{y:.0f}" for x, y in pts)


def cell(x, y, s, kind):
    if kind == "mine":
        return f'<rect x="{x+2}" y="{y+2}" width="{s-4}" height="{s-4}" rx="3" fill="{MINE}"/>'
    if kind == "others":
        return (f'<rect x="{x+3}" y="{y+3}" width="{s-6}" height="{s-6}" rx="3" fill="{OTHERS}" '
                f'fill-opacity=".18" stroke="{OTHERS}" stroke-width="2.5"/>')
    return f'<rect x="{x+2}" y="{y+2}" width="{s-4}" height="{s-4}" rx="3" fill="{ROAD}"/>'


def grid(x0, y0, cols, rows, s, kind_of):
    out = []
    for j in range(rows):
        for i in range(cols):
            c = (x0 + i * s + s / 2, y0 + j * s + s / 2)
            out.append(cell(x0 + i * s, y0 + j * s, s, kind_of(c)))
    return "".join(out)


def trail(pts, color=MINE, corridor=True, dashed=False):
    s = ""
    if corridor:
        s += (f'<polyline points="{pl(pts)}" fill="none" stroke="{color}" stroke-opacity=".38" '
              f'stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>')
    dash = ' stroke-dasharray="14 12"' if dashed else ""
    return s + (f'<polyline points="{pl(pts)}" fill="none" stroke="{color}" stroke-width="6" '
                f'stroke-linecap="round" stroke-linejoin="round"{dash}/>')


def label(x, y, text, color=TEXT, size=26, anchor="start", weight=500):
    return (f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" font-weight="{weight}" '
            f'text-anchor="{anchor}" font-family="Space Grotesk">{text}</text>')


def panel(x, y, w, h):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="28" fill="{SURF}" stroke="{BORDER}" stroke-width="2"/>'


def svg(body, h=700):
    return f'<svg viewBox="0 0 960 {h}" width="960" height="{h}" xmlns="http://www.w3.org/2000/svg">{body}</svg>'


# ---- diagrams ----------------------------------------------------------------------------------------------------

def d_cover():
    path = [(60, 300), (200, 250), (330, 300), (430, 200), (560, 240), (640, 120), (780, 170), (900, 90)]
    loop = [(560, 240), (640, 120), (780, 170), (760, 330), (620, 360), (560, 240)]
    return svg(grid(0, 0, 32, 14, 30, lambda c: "mine" if near(c, path, 26) or inside(c, loop) else "empty"), 420)


def d_roads():
    b = ""
    for j in range(3):
        for i in range(3):
            x, y = 40 + i * 310, 25 + j * 240
            park = (i, j) == (1, 1)
            b += (f'<rect x="{x}" y="{y}" width="260" height="190" rx="18" '
                  f'fill="{GREEN if park else SURF}" fill-opacity="{.22 if park else 1}"/>')
    b = f'<rect width="960" height="700" rx="28" fill="{ROAD}"/>' + b
    b += label(375, 440, "PARK", GREEN, 30, "start", 700)
    snapped = [(325, 240), (325, 480), (635, 480)]
    walked = [(15, 240), (325, 240), (400, 300), (470, 330), (540, 400), (635, 480), (945, 480)]
    b += trail(snapped, MUTED, corridor=False, dashed=True) + trail(walked)
    b += label(150, 605, "- - -  a road-only app", MUTED, 26) + label(560, 605, "——  where you really went", MINE, 26)
    return svg(b)


def d_two_ways():
    b = panel(0, 0, 465, 640) + panel(495, 0, 465, 640)
    p = [(60, 560), (120, 430), (90, 320), (200, 230), (300, 260), (360, 140), (410, 80)]
    b += trail(p)
    loop = [(560, 520), (600, 330), (700, 200), (850, 230), (900, 400), (800, 540), (620, 560), (575, 535)]
    b += f'<polygon points="{pl(loop)}" fill="{MINE}" fill-opacity=".38"/>' + trail(loop)
    b += label(232, 690, "Walk anywhere: a strip", TEXT, 28, "middle", 600)
    b += label(727, 690, "Close a loop: the inside", TEXT, 28, "middle", 600)
    return svg(b, 720)


def d_squares():
    blob = [(60, 140), (200, 70), (380, 110), (420, 300), (360, 470), (170, 500), (50, 360)]
    line = [(20, 470), (450, 120)]
    b = panel(0, 0, 465, 600) + panel(495, 0, 465, 600)
    b += f'<polygon points="{pl(blob)}" fill="{MINE}" fill-opacity=".55" stroke="{MINE}" stroke-width="4"/>'
    b += trail(line, MINE, corridor=False)
    b += label(232, 570, "✗  one line flips the whole shape", GOLD, 24, "middle", 600)
    s, ox, oy = 30, 510, 15
    blob2 = [(x + 495, y) for x, y in blob]
    line2 = [(x + 495, y) for x, y in line]
    b += grid(ox, oy, 15, 17, s, lambda c: "mine" if near(c, line2, 20) and inside(c, blob2)
              else "others" if inside(c, blob2) else "empty")
    b += trail(line2, MINE, corridor=False)
    b += f'<rect x="495" y="530" width="465" height="70" fill="{SURF}"/>'
    b += label(727, 570, "✓  you take only what you covered", GREEN, 24, "middle", 600)
    b += legend(660)
    return svg(b, 700)


def legend(y):
    return (cell(250, y - 22, 30, "mine") + label(292, y, "yours", TEXT, 24)
            + cell(470, y - 22, 30, "others") + label(512, y, "someone else's", TEXT, 24))


def d_newest():
    s, b = 26, ""
    frames = [("MONDAY", "they claim it"), ("WEDNESDAY", "you run through"), ("FRIDAY", "they come back")]
    you = [(0, 120), (300, 200)]
    them = [(150, 0), (150, 330)]
    for k, (day, what) in enumerate(frames):
        x0 = k * 325
        b += panel(x0, 0, 310, 400)

        def kind(c, k=k, x0=x0):
            lc = (c[0] - x0, c[1] - 40)
            if k == 2 and near(lc, them, 18):
                return "others"
            if k >= 1 and near(lc, you, 18):
                return "mine"
            return "others"

        b += grid(x0 + 25, 40, 10, 11, s, kind)
        b += label(x0 + 155, 350, day, GOLD, 26, "middle", 700) + label(x0 + 155, 382, what, MUTED, 22, "middle")
    b += legend(460)
    return svg(b, 490)


def d_server():
    def box(x, title, lines, icon):
        t = "".join(label(x + 145, 300 + i * 36, ln, MUTED, 25, "middle") for i, ln in enumerate(lines))
        return panel(x, 0, 290, 420) + icon + label(x + 145, 245, title, TEXT, 34, "middle", 700) + t

    phone = f'<rect x="105" y="40" width="80" height="140" rx="16" fill="none" stroke="{MINE}" stroke-width="6"/>' \
            + trail([(125, 150), (140, 110), (160, 120), (168, 70)], MINE, corridor=False)
    server = "".join(f'<rect x="{435}" y="{45 + i * 45}" width="140" height="34" rx="8" fill="none" '
                     f'stroke="{GOLD}" stroke-width="6"/><circle cx="455" cy="{62 + i * 45}" r="5" fill="{GOLD}"/>'
                     for i in range(3))
    mp = grid(785, 50, 4, 4, 32, lambda c: "mine" if c[0] + c[1] < 920 else "others")
    b = box(0, "PHONE", ["records your path,", "saves every point", "even offline"], phone)
    b += box(335, "SERVER", ["cleans the path,", "works out what", "you claimed"], server)
    b += box(670, "MAP", ["everyone sees", "the new", "territory"], mp)
    for x in (300, 635):
        b += f'<path d="M{x} 210 h26 m-12 -12 l12 12 l-12 12" stroke="{TEXT}" stroke-width="5" fill="none"/>'
    return svg(b, 430)


def d_gps():
    b = panel(0, 0, 960, 560)
    good1 = [(50, 420), (150, 380), (250, 400)]
    spike = [(250, 400), (300, 110), (345, 395)]
    good2 = [(345, 395), (440, 360)]
    car = [(440, 360), (700, 330)]
    good3 = [(700, 330), (800, 280), (910, 300)]
    for g in (good1, good2, good3):
        b += trail(g)
    b += trail(spike, MUTED, corridor=False, dashed=True) + trail(car, MUTED, corridor=False, dashed=True)
    b += label(300, 90, "✗ GPS jump: ignored", DANGER, 26, "middle", 600)
    b += label(570, 300, "✗ car speed: doesn't count", DANGER, 26, "middle", 600)
    b += label(480, 520, "the rest still counts", MINE, 26, "middle", 600)
    return svg(b, 570)


def d_privacy():
    p = [(40, 480), (160, 380), (230, 300), (330, 260), (420, 150)]
    home = (232, 300)

    def view(x0, mine_view):
        q = [(x + x0, y) for x, y in p]
        h = (home[0] + x0, home[1])
        out = panel(x0, 0, 465, 560)
        out += (f'<polyline points="{pl(q)}" fill="none" stroke="{MINE if mine_view else OTHERS}" '
                f'stroke-opacity="{.38 if mine_view else .2}" stroke-width="46" stroke-linecap="round"/>')
        if mine_view:
            out += trail(q, MINE, corridor=False)
        else:
            out += (f'<polyline points="{pl(q)}" fill="none" stroke="{OTHERS}" stroke-width="3" '
                    f'stroke-dasharray="10 8" stroke-opacity="0"/>')
        out += f'<circle cx="{h[0]}" cy="{h[1]}" r="110" fill="{SURF}" stroke="{GOLD}" stroke-width="4" stroke-dasharray="12 10"/>'
        out += (f'<path d="M{h[0]-30} {h[1]+4} l30 -26 l30 26 v28 h-60z" fill="none" stroke="{GOLD}" '
                f'stroke-width="5" stroke-linejoin="round"/>')
        return out

    b = view(0, True) + view(495, False)
    b += label(232, 610, "You: your route,", TEXT, 26, "middle", 600) + label(232, 642, "home hidden", MUTED, 24, "middle")
    b += label(727, 610, "Everyone else:", TEXT, 26, "middle", 600) + label(727, 642, "only territory, no route", MUTED, 24, "middle")
    return svg(b, 660)


def d_end():
    word = [(80, 300), (200, 150), (330, 330), (470, 140), (600, 300), (740, 160), (880, 310)]
    return svg(grid(0, 0, 32, 14, 30, lambda c: "mine" if near(c, word, 24) else "empty"), 420)


SLIDES = [
    ("QABZA · BUILDING IN PUBLIC", "How do you turn a walk into a game?",
     "The ideas behind Qabza, before you see a single screen.", d_cover, "swipe →"),
    ("01 · THE MAP", "Where you go, not where the roads go",
     "No road data needed, only your path. Cut across a park, circle a building, run laps of a ground: if you moved there, it counts.",
     d_roads, ""),
    ("02 · CLAIMING", "Two ways to claim",
     "Walk anywhere and a narrow strip along your path is yours. Close a loop and everything inside it is yours too.",
     d_two_ways, ""),
    ("03 · FAIRNESS", "No stealing a whole neighbourhood",
     "Behind the scenes the city is split into tiny squares. You take only the squares you actually covered.",
     d_squares, ""),
    ("04 · CONTESTS", "The most recent claim wins",
     "Nothing fades by itself. I weighed defence windows, sieges and fading land, and kept it simple: to keep your ground, keep moving.",
     d_newest, ""),
    ("05 · TRUST", "The phone records. The server decides.",
     "Your phone never says what you own. Otherwise the game is one hacked app away from someone owning all of Lahore.",
     d_server, ""),
    ("06 · GPS", "Bad GPS earns less, never more",
     "Phones drift and jump. Shaky data never wins extra land, fake GPS and car rides don't count, and the app tells you why.",
     d_gps, ""),
    ("07 · PRIVACY", "Your route stays yours",
     "Hide areas like your home. Other players see territory, never your route. Raw GPS isn't kept forever.",
     d_privacy, ""),
    ("MORE TO COME", "Next: what it actually looks like",
     "Would you rather defend your ground, or go take someone else's? Tell me in the comments.",
     d_end, "QABZA · Claim your city"),
]


def font_face(family, folder, file, weight):
    return (f"@font-face{{font-family:'{family}';font-weight:{weight};"
            f"src:url('{(FONTS / folder / file).as_uri()}')}}")


CSS = (font_face("Big Shoulders", "big-shoulders", "800ExtraBold/BigShoulders_800ExtraBold.ttf", 800)
       + font_face("Space Grotesk", "space-grotesk", "500Medium/SpaceGrotesk_500Medium.ttf", 500)
       + font_face("Space Grotesk", "space-grotesk", "700Bold/SpaceGrotesk_700Bold.ttf", 700)
       + f"""
@page{{size:1080px 1350px;margin:0}}
*{{box-sizing:border-box;margin:0}}
body{{background:{BG};color:{TEXT};font-family:'Space Grotesk'}}
.s{{width:1080px;height:1350px;padding:80px 60px 60px;display:flex;flex-direction:column;position:relative;
  break-after:page;overflow:hidden;background:{BG}}}
.o{{color:{GOLD};font-weight:700;font-size:28px;letter-spacing:4px}}
h1{{font-family:'Big Shoulders';font-weight:800;font-size:104px;line-height:.95;text-transform:uppercase;margin:22px 0 26px}}
p{{font-size:34px;line-height:1.35;color:{MUTED};font-weight:500}}
.d{{margin-top:auto;display:flex;justify-content:center}}
.f{{display:flex;justify-content:space-between;margin-top:34px;font-size:26px;color:{MUTED};font-weight:700}}
.f b{{color:{MINE}}}
.bar{{position:absolute;top:0;left:0;right:0;height:12px;
  background:linear-gradient(90deg,{MINE} 0 40%,{GOLD} 40% 70%,{OTHERS} 70%)}}
""")


def slide_html(i, slide):
    over, title, body, draw, extra = slide
    return (f'<section class="s"><div class="bar"></div><div class="o">{over}</div><h1>{title}</h1><p>{body}</p>'
            f'<div class="d">{draw()}</div><div class="f"><b>{extra}</b><span>{i + 1} / {TOTAL}</span></div></section>')


def page(sections):
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{sections}</body></html>"


def chrome(*args):
    subprocess.run([str(CHROME), "--headless=new", "--hide-scrollbars", "--virtual-time-budget=3000", *args],
                   check=True, capture_output=True)


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    if not CHROME.exists():
        sys.exit("Chrome not found")
    out = HERE / "out"
    out.mkdir(exist_ok=True)
    build = HERE / "build"
    build.mkdir(exist_ok=True)
    for i, s in enumerate(SLIDES):
        f = build / f"slide{i + 1}.html"
        f.write_text(page(slide_html(i, s)), encoding="utf-8")
        chrome(f"--screenshot={out / f'slide-{i + 1:02d}.png'}", "--window-size=1080,1350", f.as_uri())
    allf = build / "all.html"
    allf.write_text(page("".join(slide_html(i, s) for i, s in enumerate(SLIDES))), encoding="utf-8")
    chrome(f"--print-to-pdf={out / 'qabza-post-2-carousel.pdf'}", "--no-pdf-header-footer", allf.as_uri())
    print(f"{len(SLIDES)} PNGs + 1 PDF in {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
