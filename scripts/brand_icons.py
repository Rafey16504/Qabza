"""Render QABZA's app icon, Android adaptive icon layers, splash mark and iOS Icon Composer layer from one geometry.

The mark (DESIGN.md "Logo"): a saffron loop with the claimed area filled inside it and a trail leaving it, which
also reads as a Q. Pure stdlib: shapes are signed distance functions, anti-aliased by pixel coverage.

Usage (repo root):
    python scripts/brand_icons.py            # write all assets into apps/mobile/assets
    python scripts/brand_icons.py --check    # exit 1 if any written asset differs from a fresh render
"""

from __future__ import annotations

import argparse
import math
import struct
import sys
import zlib
from pathlib import Path

ASSETS = Path("apps/mobile/assets")
INK = (0x0F, 0x12, 0x17)
SAFFRON = (0xFF, 0xB0, 0x20)
WHITE = (0xFF, 0xFF, 0xFF)

# Mark geometry in a 1024 box (keep in sync with the SVG below): a rounded-square loop (a claimed block, not a
# lens) whose trail crosses its corner like the stroke of a Q.
CX, CY = 490.0, 480.0
HALF, CORNER_R, RING_W = 250.0, 130.0, 92.0
TAIL = ((600.0, 590.0), (800.0, 790.0))
FILL_ALPHA = 0.32


def seg_dist(px: float, py: float, a: tuple[float, float], b: tuple[float, float]) -> float:
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def rounded_box(x: float, y: float, half: float, r: float) -> float:
    qx, qy = abs(x - CX) - half + r, abs(y - CY) - half + r
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def mark_coverage(x: float, y: float, px: float) -> tuple[float, float]:
    """(stroke coverage, inner-fill coverage) at a point in mark space; `px` = one pixel in mark units."""
    box = rounded_box(x, y, HALF, CORNER_R)
    ring = abs(box) - RING_W / 2
    tail = seg_dist(x, y, *TAIL) - RING_W / 2
    stroke = min(ring, tail)
    inner = box + RING_W / 2
    return max(0.0, min(1.0, 0.5 - stroke / px)), max(0.0, min(1.0, 0.5 - inner / px))


def render(size: int, scale: float, bg: tuple[int, int, int] | None, fg: tuple[int, int, int], fill: bool) -> bytes:
    """RGBA rows. `scale` shrinks the mark around the canvas centre (adaptive-icon safe zone)."""
    k = 1024.0 / size / scale
    off = 512.0 - 512.0 / scale
    rows = bytearray()
    for j in range(size):
        rows.append(0)
        for i in range(size):
            s, f = mark_coverage((i + 0.5) * k + off, (j + 0.5) * k + off, k)
            a_fill = f * FILL_ALPHA if fill else 0.0
            a = s + (1 - s) * a_fill
            if bg is None:
                rows += bytes((*fg, round(255 * a)))
            else:
                rows += bytes(round(bg[c] + (fg[c] - bg[c]) * a) for c in range(3)) + b"\xff"
    return bytes(rows)


def png(size: int, rows: bytes) -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")


def solid(size: int, rgb: tuple[int, int, int]) -> bytes:
    return png(size, (b"\x00" + bytes((*rgb, 255)) * size) * size)


SVG = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect x="{CX - HALF + RING_W / 2:g}" y="{CY - HALF + RING_W / 2:g}" width="{2 * HALF - RING_W:g}"
        height="{2 * HALF - RING_W:g}" rx="{CORNER_R - RING_W / 2:g}" fill="#FFB020" fill-opacity="{FILL_ALPHA}"/>
  <rect x="{CX - HALF:g}" y="{CY - HALF:g}" width="{2 * HALF:g}" height="{2 * HALF:g}" rx="{CORNER_R:g}" fill="none"
        stroke="#FFB020" stroke-width="{RING_W:g}"/>
  <line x1="{TAIL[0][0]:g}" y1="{TAIL[0][1]:g}" x2="{TAIL[1][0]:g}" y2="{TAIL[1][1]:g}" stroke="#FFB020"
        stroke-width="{RING_W:g}" stroke-linecap="round"/>
</svg>
"""

ICON_JSON = """{
  "fill": { "solid": "srgb:0.05882,0.07059,0.09020,1.00000" },
  "groups": [
    {
      "layers": [{ "image-name": "qabza-mark.svg", "name": "qabza-mark" }],
      "shadow": { "kind": "neutral", "opacity": 0.3 },
      "translucency": { "enabled": false, "value": 0.5 }
    }
  ],
  "supported-platforms": { "circles": ["watchOS"], "squares": "shared" }
}
"""


def outputs() -> dict[Path, bytes]:
    img = ASSETS / "images"
    return {
        img / "icon.png": png(1024, render(1024, 0.82, INK, SAFFRON, True)),
        img / "android-icon-foreground.png": png(512, render(512, 0.56, None, SAFFRON, True)),
        img / "android-icon-background.png": solid(512, INK),
        img / "android-icon-monochrome.png": png(432, render(432, 0.56, None, WHITE, False)),
        img / "splash-icon.png": png(288, render(288, 1.0, None, SAFFRON, True)),
        ASSETS / "expo.icon" / "Assets" / "qabza-mark.svg": SVG.encode(),
        ASSETS / "expo.icon" / "icon.json": ICON_JSON.encode(),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="only compare, write nothing")
    args = parser.parse_args()
    if not ASSETS.is_dir():
        print("Run from the repo root.", file=sys.stderr)
        return 1
    stale = 0
    for path, data in outputs().items():
        same = path.exists() and path.read_bytes() == data
        if args.check:
            stale += not same
            if not same:
                print(f"stale: {path}")
        elif not same:
            path.write_bytes(data)
            print(f"wrote {path}")
    if args.check:
        print("brand assets up to date" if stale == 0 else f"{stale} stale asset(s)")
    return 1 if stale else 0


if __name__ == "__main__":
    sys.exit(main())
