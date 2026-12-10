"""Render the post 3 carousel (the first look): 7 slides, 1080x1350 (4:5), as Instagram PNGs, plus the same PNGs and a PDF for
LinkedIn. Same look as the post 2 carousel, whose styles and drawings it reuses.

The screenshots in screens/ are 1080x2400 emulator captures of a simulated walk among sample players. Only the row
ranges listed here are shown, which cuts the status bar, tab bar and route card. Uses headless Chrome.

Usage (repo root):
    python marketing/instagram/media/03-first-look/make_carousel.py
"""

from __future__ import annotations

import argparse
import importlib.util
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

NOTE = "Test build · simulated walk · sample players"
SHOT_W = 1080  # screenshot width in px
SHOT_H = 890  # tallest a screenshot is drawn on a slide

# (overline, title, body, art, footer). Art is a function (the cover and end slides) or (screenshot, [(top, bottom) rows]).
SLIDES = [
    ("QABZA · BUILDING IN PUBLIC", "Go for a walk. Here's what becomes yours.",
     "Walk, run or ride, and the ground you cover is claimed. Here's one walk, start to finish.",
     lambda: shot("4-claim", [(830, 1340)], 520), "swipe → · test build, simulated walk"),
    ("01 · START", "Press start", "Walk, run or ride. Wherever you go counts.",
     ("1-start", [(450, 1760), (2095, 2335)]), NOTE),
    ("02 · ON THE MOVE", "Watch it add up", "A live estimate of what you're claiming while you move.",
     ("2-recording", [(430, 2080)]), NOTE),
    ("03 · FINISH", "Hold to finish", "A press and hold, so a bump in your pocket doesn't end your walk.",
     ("3-finish", [(1355, 2335)]), NOTE),
    ("04 · THE CLAIM", "That ground is yours",
     "The server checks the route and decides. Close a loop and the inside counts too.",
     ("4-claim", [(232, 1800)]), NOTE),
    ("05 · NEXT DOOR", "Who's around you",
     "Pink with a solid line is yours. Turquoise with a dashed line is someone else's.",
     ("5-territory", [(232, 1955)]), NOTE),
    ("YOUR TURN", "What would you claim first: your street, your park or your commute?",
     "Tell me in the comments.", post2.d_end, "QABZA · Claim your city"),
]


def shot(name, ranges, max_h):
    rows = sum(b - a for a, b in ranges)
    k = min(max_h / rows, 960 / SHOT_W)
    src = (HERE / "screens" / f"{name}.png").as_uri()
    parts = "".join(
        f'<div style="height:{(b - a) * k:.1f}px;overflow:hidden">'
        f'<img src="{src}" style="display:block;width:{SHOT_W * k:.1f}px;margin-top:{-a * k:.1f}px"></div>'
        for a, b in ranges)
    return f'<div class="shot" style="width:{SHOT_W * k:.1f}px">{parts}</div>'


def slide_html(i, slide, shot_h):
    over, title, body, art, footer = slide
    drawing = art() if callable(art) else shot(*art, shot_h)
    kind = "cover" if callable(art) else "screen"
    return (f'<section class="s {kind}"><div class="bar"></div><div class="o">{over}</div><h1>{title}</h1>'
            f'<p>{body}</p><div class="d">{drawing}</div>'
            f'<div class="f"><b>{footer}</b><span>{i + 1} / {len(SLIDES)}</span></div></section>')


def page(sections):
    css = post2.CSS + f"""
.s{{padding:70px 60px 44px}}
.screen h1{{font-size:88px;margin:14px 0 14px}}
.screen p{{font-size:32px}}
.screen .d{{margin:auto 0}}
.screen .f{{margin-top:0;font-size:22px}}
.shot{{border:3px solid {post2.BORDER};border-radius:36px;overflow:hidden}}
"""
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{sections}</body></html>"


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    if not post2.CHROME.exists():
        sys.exit("Chrome not found")
    build = HERE / "build"
    png_out = HERE / "out"
    pdf_out = LINKEDIN / "03-first-look/out"
    for folder in (build, png_out, pdf_out):
        folder.mkdir(parents=True, exist_ok=True)
    for i, s in enumerate(SLIDES):
        f = build / f"slide{i + 1}.html"
        f.write_text(page(slide_html(i, s, SHOT_H)), encoding="utf-8")
        post2.chrome(f"--screenshot={png_out / f'slide-{i + 1:02d}.png'}", "--window-size=1080,1350", f.as_uri())
    for png in sorted(png_out.glob("slide-*.png")):
        shutil.copy(png, pdf_out / png.name)
    allf = build / "all.html"
    allf.write_text(page("".join(slide_html(i, s, SHOT_H) for i, s in enumerate(SLIDES))),
                    encoding="utf-8")
    pdf = pdf_out / "qabza-post-3-carousel.pdf"
    post2.chrome(f"--print-to-pdf={pdf}", "--no-pdf-header-footer", allf.as_uri())
    print(f"{len(SLIDES)} PNGs in {png_out.relative_to(ROOT)}, PNGs + PDF in {pdf_out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
