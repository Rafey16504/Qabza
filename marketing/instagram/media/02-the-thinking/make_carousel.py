"""Render the Instagram post 2 carousel (the thinking behind Qabza): 9 slides, 1080x1350 (4:5), as PNGs.

The LinkedIn post 2 slides with Instagram wording: Qabza is an app, not a game, and no real places are named.
Drawings and look come from the LinkedIn script. Uses headless Chrome for rendering.

Usage (repo root):
    python marketing/instagram/media/02-the-thinking/make_carousel.py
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


def d_points_to_ground():
    """This post's own cover: bare GPS points on the left turn into claimed squares on the right."""
    path = [(30, 450), (170, 470), (300, 380), (380, 250), (500, 200), (620, 260), (730, 380), (850, 330), (935, 160)]
    cells = li.grid(0, 0, 16, 10, 60, lambda c: "mine" if c[0] > 450 and li.near(c, path, 50) else "empty")
    dots = ""
    for (x1, y1), (x2, y2) in zip(path, path[1:]):
        for k in range(3):
            x, y = x1 + (x2 - x1) * k / 3, y1 + (y2 - y1) * k / 3
            dots += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="9" fill="{li.TEXT}"/>'
    return li.svg(cells + dots, 600)


SLIDES = list(li.SLIDES)
SLIDES[0] = ("QABZA · BUILDING IN PUBLIC", "How do you make every walk count?",
             "The ideas behind Qabza, before you see a single screen.", d_points_to_ground, "swipe →")
SLIDES[5] = ("05 · TRUST", "The phone records. The server decides.",
             "Your phone never says what you own. Otherwise one hacked app could claim the whole city.",
             li.d_server, "")


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    if not li.CHROME.exists():
        sys.exit("Chrome not found")
    out, build = HERE / "out", HERE / "build"
    out.mkdir(exist_ok=True)
    build.mkdir(exist_ok=True)
    for i, s in enumerate(SLIDES):
        f = build / f"slide{i + 1}.html"
        f.write_text(li.page(li.slide_html(i, s)), encoding="utf-8")
        li.chrome(f"--screenshot={out / f'slide-{i + 1:02d}.png'}", "--window-size=1080,1350", f.as_uri())
    print(f"{len(SLIDES)} PNGs in {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
