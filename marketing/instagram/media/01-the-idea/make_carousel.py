"""Render the Instagram post 1 carousel (the idea behind Qabza): 6 slides, 1080x1920 (9:16, phone), as PNGs.

Reuses the drawing helpers and look of the LinkedIn post 2 carousel. No app screenshots and no real places.
Uses headless Chrome for rendering.

Usage (repo root):
    python marketing/instagram/media/01-the-idea/make_carousel.py
"""

from __future__ import annotations

import argparse
import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
_SRC = ROOT / "marketing/linkedin/media/02-architecture/make_carousel.py"
_spec = importlib.util.spec_from_file_location("li_carousel", _SRC)
li = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(li)

# Phone shape (9:16). Content sits in the middle 1080x1440 so the feed's 3:4 crop cuts no text or drawing.
li.CSS += "@page{size:1080px 1920px}.s{height:1920px;padding:300px 60px 300px}"

MINE, OTHERS, GOLD, MUTED = li.MINE, li.OTHERS, li.GOLD, li.MUTED


def d_streak():
    days = "1111111111110110100100000000"
    b = ""
    for k, on in enumerate(days):
        x, y = 170 + (k % 7) * 110, 30 + (k // 7) * 115
        b += li.cell(x, y, 96, "mine" if on == "1" else "empty")
    for w in range(4):
        b += li.label(140, 88 + w * 115, f"WEEK {w + 1}", MUTED, 22, "end", 700)
    return li.svg(b, 500)


def d_strip():
    path = [(40, 520), (180, 430), (250, 300), (400, 250), (520, 330), (660, 210), (780, 120), (920, 90)]
    return li.svg(li.grid(0, 0, 32, 20, 30, lambda c: "mine" if li.near(c, path, 26) else "empty")
                  , 600)


def d_loop():
    loop = [(220, 520), (170, 330), (300, 150), (560, 90), (780, 200), (800, 420), (620, 540), (220, 520)]
    lead = [(40, 580), (220, 520)]
    return li.svg(li.grid(0, 0, 32, 20, 30, lambda c: "mine" if li.inside(c, loop) or li.near(c, lead + loop, 26)
                          else "empty"), 600)


def d_take_back():
    yours = [(20, 280), (440, 280)]
    theirs = [(230, 20), (230, 560)]
    b = ""
    for k, (title, sub) in enumerate([("YOU", "claim a street"), ("THEN THEY", "run through it")]):
        x0 = k * 495
        b += li.panel(x0, 0, 465, 640)

        def kind(c, k=k, x0=x0):
            lc = (c[0] - x0, c[1])
            if k == 1 and li.near(lc, theirs, 20):
                return "others"
            return "mine" if li.near(lc, yours, 60) else "empty"

        b += li.grid(x0 + 22, 22, 14, 17, 30, kind)
        b += li.label(x0 + 232, 580, title, GOLD, 28, "middle", 700)
        b += li.label(x0 + 232, 616, sub, MUTED, 24, "middle")
    return li.svg(b + li.legend(710), 730)


SLIDES = [
    ("QABZA · BUILDING IN PUBLIC", "What if your run won you land?",
     "I'm building an app that puts real streets up for grabs.", li.d_cover, "swipe →"),
    ("THE PROBLEM", "Motivation doesn't last",
     "Streaks break. Step goals get boring. After a few weeks, most fitness apps are a log of numbers.",
     d_streak, ""),
    ("THE IDEA", "Move, and the ground is yours",
     "Walk, run or ride. The ground you cover on the real map becomes yours.", d_strip, ""),
    ("LOOPS", "Close a loop, claim the inside",
     "Run a lap around a park and everything inside it is yours too.", d_loop, ""),
    ("THE CATCH", "Others want it too",
     "If someone runs through your ground after you, it's theirs. Then it's your move.", d_take_back, ""),
    ("WHAT'S NEXT", "Coming soon",
     "I'll share the whole build here, and test it on my own runs once it's ready.", li.d_end,
     "QABZA · Claim your city"),
]


def slide_html(i, slide):
    over, title, body, draw, extra = slide
    return (f'<section class="s"><div class="bar"></div><div class="o">{over}</div><h1>{title}</h1><p>{body}</p>'
            f'<div class="d">{draw()}</div><div class="f"><b>{extra}</b><span>{i + 1} / {len(SLIDES)}</span></div>'
            f'</section>')


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    if not li.CHROME.exists():
        sys.exit("Chrome not found")
    out, build = HERE / "out", HERE / "build"
    out.mkdir(exist_ok=True)
    build.mkdir(exist_ok=True)
    for i, s in enumerate(SLIDES):
        f = build / f"slide{i + 1}.html"
        f.write_text(li.page(slide_html(i, s)), encoding="utf-8")
        li.chrome(f"--screenshot={out / f'slide-{i + 1:02d}.png'}", "--window-size=1080,1920", f.as_uri())
    print(f"{len(SLIDES)} PNGs in {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
