"""Render the Instagram post 2 carousel (the thinking behind Qabza): 9 slides, 1080x1920 (9:16, phone), as PNGs.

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

# Phone shape (9:16). Content sits in the middle 1080x1440 so the feed's 3:4 crop cuts no text or drawing.
li.CSS += "@page{size:1080px 1920px}.s{height:1920px;padding:300px 60px 300px}"

SLIDES = list(li.SLIDES)
SLIDES[0] = ("QABZA · BUILDING IN PUBLIC", "How do you make every walk count?",
             "The ideas behind Qabza, before you see a single screen.", li.d_cover, "swipe →")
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
        li.chrome(f"--screenshot={out / f'slide-{i + 1:02d}.png'}", "--window-size=1080,1920", f.as_uri())
    print(f"{len(SLIDES)} PNGs in {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
