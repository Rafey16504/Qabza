"""Render QABZA's app icon, Android adaptive icon layers, splash mark and iOS Icon Composer layer from one geometry.

The mark is L15 "Compass Q" (DESIGN.md §8) on a 100x100 grid: a magenta ring, marigold N/S/E/W ticks, a turquoise
needle that crosses the ring like the tail of a Q, and a magenta centre dot, on deep indigo. Pure stdlib: shapes are
signed distance functions, anti-aliased by pixel coverage.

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
RGB = tuple[int, int, int]

# Truck Art brand values (apps/mobile/src/theme/colors.ts `brand`).
INDIGO: RGB = (0x15, 0x10, 0x2B)
MAGENTA: RGB = (0xFF, 0x2E, 0x88)
MARIGOLD: RGB = (0xFF, 0x8A, 0x00)
TURQUOISE: RGB = (0x19, 0xE3, 0xC6)
WHITE: RGB = (0xFF, 0xFF, 0xFF)

# L15 geometry on the 100 grid (keep in sync with SVG below).
C = (50.0, 50.0)
RING_R, RING_W = 28.0, 7.0
TICK_W = 3.0
TICKS = (((50.0, 16.0), (50.0, 24.0)), ((50.0, 76.0), (50.0, 84.0)), ((16.0, 50.0), (24.0, 50.0)),
         ((76.0, 50.0), (84.0, 50.0)))
NEEDLE = ((50.0, 50.0), (60.0, 44.0), (88.0, 88.0), (44.0, 60.0))
DOT_R = 6.0
TILE_R = 22.0  # rounded-square ground of the splash tile, like the iOS icon mask


def seg_dist(px: float, py: float, a: tuple[float, float], b: tuple[float, float]) -> float:
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def polygon_dist(px: float, py: float, pts: tuple[tuple[float, float], ...]) -> float:
    """Signed distance to a simple polygon (negative inside)."""
    d = min(seg_dist(px, py, pts[i - 1], pts[i]) for i in range(len(pts)))
    inside = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i - 1], pts[i]
        if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1:
            inside = not inside
    return -d if inside else d


def rounded_square(px: float, py: float, half: float, r: float) -> float:
    qx, qy = abs(px - 50.0) - half + r, abs(py - 50.0) - half + r
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def layers(x: float, y: float) -> list[tuple[float, RGB]]:
    """Signed distance of each layer at a grid point, bottom to top, with its colour."""
    return [
        (min(seg_dist(x, y, a, b) for a, b in TICKS) - TICK_W / 2, MARIGOLD),
        (abs(math.hypot(x - C[0], y - C[1]) - RING_R) - RING_W / 2, MAGENTA),
        (polygon_dist(x, y, NEEDLE), TURQUOISE),
        (math.hypot(x - C[0], y - C[1]) - DOT_R, MAGENTA),
    ]


def cover(d: float, px: float) -> float:
    return max(0.0, min(1.0, 0.5 - d / px))


def render(size: int, scale: float, ground: str, mono: RGB | None = None) -> bytes:
    """RGBA rows. `scale` shrinks the mark around the centre (adaptive-icon safe zone).
    ground: 'full' = indigo everywhere, 'tile' = indigo rounded square, 'none' = transparent.
    mono: draw every layer in this one colour (Android monochrome)."""
    k = 100.0 / size / scale  # grid units per pixel
    off = 50.0 - 50.0 / scale
    rows = bytearray()
    for j in range(size):
        rows.append(0)
        for i in range(size):
            x, y = (i + 0.5) * k + off, (j + 0.5) * k + off
            if ground == "full":
                rgb, a = list(map(float, INDIGO)), 1.0
            elif ground == "tile":
                rgb, a = list(map(float, INDIGO)), cover(rounded_square(x, y, 50.0, TILE_R), k)
            else:
                rgb, a = [0.0, 0.0, 0.0], 0.0
            for d, col in layers(x, y):
                c = cover(d, k)
                if c == 0.0:
                    continue
                col = mono or col
                na = c + a * (1 - c)
                rgb = [(col[n] * c + rgb[n] * a * (1 - c)) / na for n in range(3)]
                a = na
            rows += bytes(round(v) for v in rgb) + bytes((round(255 * a),))
    return bytes(rows)


def png(size: int, rows: bytes) -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")


def solid(size: int, rgb: RGB) -> bytes:
    return png(size, (b"\x00" + bytes((*rgb, 255)) * size) * size)


def hexc(rgb: RGB) -> str:
    return "#%02X%02X%02X" % rgb


TICK_PATH = " ".join(f"M{a[0]:g} {a[1]:g}L{b[0]:g} {b[1]:g}" for a, b in TICKS)
# Icon Composer places a layer at its own size on the 1024 pt canvas: without width/height it drew 100 pt (tiny).
SVG = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">
  <path d="{TICK_PATH}" stroke="{hexc(MARIGOLD)}" stroke-width="{TICK_W:g}" stroke-linecap="round"/>
  <circle cx="{C[0]:g}" cy="{C[1]:g}" r="{RING_R:g}" fill="none" stroke="{hexc(MAGENTA)}" stroke-width="{RING_W:g}"/>
  <polygon points="{' '.join(f'{x:g},{y:g}' for x, y in NEEDLE)}" fill="{hexc(TURQUOISE)}"/>
  <circle cx="{C[0]:g}" cy="{C[1]:g}" r="{DOT_R:g}" fill="{hexc(MAGENTA)}"/>
</svg>
"""

ICON_JSON = """{
  "fill": { "solid": "srgb:%.5f,%.5f,%.5f,1.00000" },
  "groups": [
    {
      "layers": [{ "image-name": "qabza-mark.svg", "name": "qabza-mark" }],
      "shadow": { "kind": "neutral", "opacity": 0.3 },
      "translucency": { "enabled": false, "value": 0.5 }
    }
  ],
  "supported-platforms": { "circles": ["watchOS"], "squares": "shared" }
}
""" % tuple(c / 255 for c in INDIGO)


def outputs() -> dict[Path, bytes]:
    img = ASSETS / "images"
    return {
        img / "icon.png": png(1024, render(1024, 1.0, "full")),
        # Foreground in the 66 dp safe circle of the 108 dp canvas: the needle tip is 53.7 units from the centre.
        img / "android-icon-foreground.png": png(512, render(512, 0.56, "none")),
        img / "android-icon-background.png": solid(512, INDIGO),
        img / "android-icon-monochrome.png": png(432, render(432, 0.56, "none", WHITE)),
        # The splash shows the icon tile, so it reads the same on the light and the dark splash ground.
        img / "splash-icon.png": png(288, render(288, 1.0, "tile")),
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
