"""Render the post 4 carousel (the first real build): 5 slides, 1080x1350 (4:5), as Instagram PNGs, plus the same PNGs
and a PDF for LinkedIn. Same look as the post 2 and 3 carousels, whose styles and drawings it reuses.

No phone screenshots (the real ones show real streets): every drawing is made here. Uses headless Chrome. Fonts come
from node_modules; a worktree without it uses the main checkout's copy.

Usage (repo root):
    python marketing/instagram/media/04-first-real-build/make_carousel.py
"""

from __future__ import annotations

import argparse
import importlib.util
import math
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
LINKEDIN = ROOT / "marketing/linkedin/media"

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("post2", LINKEDIN / "02-architecture/make_carousel.py")
post2 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(post2)
P = post2


def fonts_css():
    """post2.CSS points at this checkout's node_modules; fall back to the first parent folder that has the fonts."""
    for base in (ROOT, *ROOT.parents):
        fonts = base / "node_modules/@expo-google-fonts"
        if fonts.exists():
            return P.CSS.replace(P.FONTS.as_uri(), fonts.as_uri())
    sys.exit("Fonts not found (run npm install in the main checkout)")


def jitter(n, seed, spread):
    """A fixed, repeatable cloud of GPS fixes around (0, 0): a standing player's wobble."""
    pts, x, y, s = [], 0.0, 0.0, seed
    for _ in range(n):
        s = (s * 1103515245 + 12345) % 2**31
        a = s / 2**31 * 2 * math.pi
        s = (s * 1103515245 + 12345) % 2**31
        r = spread * (0.35 + 0.65 * s / 2**31)
        x, y = 0.6 * x + r * math.cos(a), 0.6 * y + r * math.sin(a)
        pts.append((x, y))
    return pts


def person(x, y, color=P.TEXT):
    return (f'<circle cx="{x}" cy="{y - 34}" r="14" fill="{color}"/>'
            f'<path d="M{x} {y - 18} v34 M{x - 20} {y} h40 M{x} {y + 16} l-14 26 M{x} {y + 16} l14 26" '
            f'stroke="{color}" stroke-width="7" stroke-linecap="round" fill="none"/>')


def stat(x, w, value, caption, color, sub):
    return (P.panel(x, 0, w, 420) + P.label(x + w / 2, 70, caption, P.GOLD, 26, "middle", 700)
            + f'<text x="{x + w / 2}" y="250" fill="{color}" font-size="108" font-weight="800" text-anchor="middle" '
              f'font-family="Big Shoulders">{value}</text>'
            + P.label(x + w / 2, 360, sub, P.MUTED, 26, "middle"))


def d_cover():
    b = stat(0, 440, "0 m", "MOVED", P.MUTED, "stood on the spot")
    b += stat(520, 440, "+400 m²", "CLAIMED", P.MINE, "said the app")
    b += f'<path d="M455 210 h40 m-16 -16 l16 16 l-16 16" stroke="{P.TEXT}" stroke-width="6" fill="none"/>'
    return P.svg(b, 430)


def wobble_grid(x0, w, h, pts, claim):
    """A panel of small squares with a jitter trail; squares under the trail are claimed only if `claim`."""
    s = 30
    cols, rows = int(w // s) - 1, int(h // s) - 2
    gx, gy = x0 + (w - cols * s) / 2, 30
    kind = (lambda c: "mine" if P.near(c, pts, 22) else "empty") if claim else (lambda c: "empty")
    return P.panel(x0, 0, w, h) + P.grid(gx, gy, cols, rows, s, kind)


def d_why():
    cx, cy = 480, 300
    pts = [(cx + x, cy + y) for x, y in jitter(46, 7, 120)]
    b = wobble_grid(0, 960, 620, pts, True)
    b += (f'<polyline points="{P.pl(pts)}" fill="none" stroke="{P.TEXT}" stroke-opacity=".7" stroke-width="3" '
          f'stroke-linejoin="round"/>')
    b += "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="5" fill="{P.TEXT}"/>' for x, y in pts)
    b += f'<circle cx="{cx}" cy="{cy}" r="22" fill="{P.GOLD}" stroke="{P.BG}" stroke-width="5"/>'
    b += P.label(480, 590, "● you, not moving   ·   GPS fixes   ·   ■ claimed", P.MUTED, 26, "middle", 600)
    return P.svg(b, 630)


def d_fix():
    cx, cy = 232, 260
    pts = [(cx + x * 0.8, cy + y * 0.8) for x, y in jitter(40, 7, 120)]
    b = wobble_grid(0, 465, 560, pts, False)
    b += (f'<polyline points="{P.pl(pts)}" fill="none" stroke="{P.MUTED}" stroke-width="3" '
          f'stroke-dasharray="8 7" stroke-linejoin="round"/>')
    b += f'<circle cx="{cx}" cy="{cy}" r="20" fill="{P.GOLD}" stroke="{P.BG}" stroke-width="5"/>'
    walk = [(560, 470), (640, 380), (700, 400), (770, 280), (860, 220), (900, 110)]
    b += wobble_grid(495, 465, 560, walk, True) + P.trail(walk, P.MINE, corridor=False)
    b += P.label(232, 530, "✗  standing: 0 m²", P.DANGER, 28, "middle", 700)
    b += P.label(727, 530, "✓  moved 50 m+: a strip", P.GREEN, 28, "middle", 700)
    return P.svg(b, 570)


def d_disk():
    cx, cy, r = 480, 400, 300
    b = P.panel(0, 0, 960, 620)

    def arc(a0, a1, color, width=56, cap="butt"):
        x0, y0 = cx - r * math.cos(a0), cy - r * math.sin(a0)
        x1, y1 = cx - r * math.cos(a1), cy - r * math.sin(a1)
        return (f'<path d="M{x0:.1f} {y0:.1f} A{r} {r} 0 0 1 {x1:.1f} {y1:.1f}" fill="none" stroke="{color}" '
                f'stroke-width="{width}" stroke-linecap="{cap}"/>')

    b += arc(0, math.pi, P.ROAD)
    b += arc(0, math.pi * 0.6, P.GREEN) + arc(math.pi * 0.6, math.pi * 0.82, P.GOLD)
    b += arc(math.pi * 0.82, math.pi, P.DANGER)
    nx, ny = cx + (r - 70) * math.cos(math.radians(8)), cy - (r - 70) * math.sin(math.radians(8))
    b += (f'<line x1="{cx}" y1="{cy}" x2="{nx:.0f}" y2="{ny:.0f}" stroke="{P.TEXT}" stroke-width="10" '
          f'stroke-linecap="round"/><circle cx="{cx}" cy="{cy}" r="22" fill="{P.TEXT}"/>')
    b += (f'<text x="{cx}" y="{cy - 90}" fill="{P.DANGER}" font-size="120" font-weight="800" text-anchor="middle" '
          f'font-family="Big Shoulders">100%</text>')
    b += P.label(cx, cy + 80, "DISK IO BUDGET USED", P.GOLD, 28, "middle", 700)
    b += P.label(cx, cy + 128, "with 8 test accounts", P.MUTED, 28, "middle")
    b += P.label(cx, cy + 176, "fix: one worker · log cleaned nightly · idle runs skip", P.TEXT, 26, "middle", 600)
    return P.svg(b, 620)


SLIDES = [
    ("QABZA · BUILDING IN PUBLIC", "I stood still. My app gave me land.",
     "1 minute 41 seconds without moving: 400 m² claimed. The first real build, on my own phone.",
     d_cover, "swipe →"),
    ("01 · WHY", "GPS never sits still",
     "Even when you don't move, your position jumps around by a few metres. Qabza turned that wobble into territory.",
     d_why, ""),
    ("02 · THE FIX", "Wobble doesn't count",
     "The server now ignores standing jitter, and anything under 50 m earns nothing. The ground has to be earned.",
     d_fix, ""),
    ("03 · THE OTHER SURPRISE", "8 test accounts. Disk budget gone.",
     "Not users: my own background jobs, doing work nobody needed.",
     d_disk, ""),
    ("THE LESSON", "Passing tests ≠ working",
     "Tests check the cases you thought of. Real use finds the ones you didn't. Go outside and use the thing.",
     P.d_end, "QABZA · Claim your city"),
]


def slide_html(i, slide):
    over, title, body, draw, footer = slide
    return (f'<section class="s"><div class="bar"></div><div class="o">{over}</div><h1>{title}</h1><p>{body}</p>'
            f'<div class="d">{draw()}</div>'
            f'<div class="f"><b>{footer}</b><span>{i + 1} / {len(SLIDES)}</span></div></section>')


def page(css, sections):
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{sections}</body></html>"


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    if not P.CHROME.exists():
        sys.exit("Chrome not found")
    css = fonts_css()
    build = HERE / "build"
    png_out = HERE / "out"
    pdf_out = LINKEDIN / "04-first-real-build/out"
    for folder in (build, png_out, pdf_out):
        folder.mkdir(parents=True, exist_ok=True)
    for i, s in enumerate(SLIDES):
        f = build / f"slide{i + 1}.html"
        f.write_text(page(css, slide_html(i, s)), encoding="utf-8")
        P.chrome(f"--screenshot={png_out / f'slide-{i + 1:02d}.png'}", "--window-size=1080,1350", f.as_uri())
    for png in sorted(png_out.glob("slide-*.png")):
        shutil.copy(png, pdf_out / png.name)
    allf = build / "all.html"
    allf.write_text(page(css, "".join(slide_html(i, s) for i, s in enumerate(SLIDES))), encoding="utf-8")
    pdf = pdf_out / "qabza-post-4-carousel.pdf"
    P.chrome(f"--print-to-pdf={pdf}", "--no-pdf-header-footer", allf.as_uri())
    print(f"{len(SLIDES)} PNGs in {png_out.relative_to(ROOT)}, PNGs + PDF in {pdf_out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
