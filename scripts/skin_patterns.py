"""Render the territory skin patterns (step 25) as tiling PNGs for the map's fill-pattern layer.

Each skin is a repeating motif drawn in one neutral ink with partial alpha, laid over the owner's translucent
territory fill (magenta = mine, turquoise = others) and under the outlines, so the pattern never replaces the
mine / others colour or outline difference. Two inks: a pale one for the night map, a dark one for the day map
(the app's text colours, docs/DESIGN.md). Each tile comes at 1x, 2x and 3x (React Native picks by screen density).
Pure stdlib: shapes are signed distances, anti-aliased by 4x4 supersampling.

Usage (repo root):
    python scripts/skin_patterns.py            # write apps/mobile/assets/skins/<skin>-<scheme>[@2x|@3x].png
    python scripts/skin_patterns.py --check    # exit 1 if any written tile differs from a fresh render
"""

from __future__ import annotations

import argparse
import math
import struct
import sys
import zlib
from pathlib import Path
from typing import Callable

OUT = Path("apps/mobile/assets/skins")
TILE_PT = 24  # tile edge in points at 1x
INKS = {"dark": ((251, 243, 255), 0.55), "light": ((18, 15, 31), 0.45)}
SCALES = {"": 1, "@2x": 2, "@3x": 3}
LINE = 0.07  # stroke half-width, as a fraction of the tile


def stripes(u: float, v: float) -> float:
    # Diagonal bands, two per tile, continuous across tile edges.
    d = ((u + v) * 2) % 1.0
    return abs(d - 0.5) / (2 * math.sqrt(2)) - LINE / 1.4


def dots(u: float, v: float) -> float:
    centres = ((0.25, 0.25), (0.75, 0.75))
    return min(math.hypot(u - cx, v - cy) for cx, cy in centres) - 0.11


def chevrons(u: float, v: float) -> float:
    # A V every half tile, pointing up.
    d = (v + abs(u - 0.5)) * 2 % 1.0
    return abs(d - 0.5) / 2 - LINE / 1.4


def jaali(u: float, v: float) -> float:
    # A diamond lattice, like a carved jaali screen.
    a = abs(((u + v) % 1.0) - 0.5)
    b = abs(((u - v) % 1.0) - 0.5)
    return min(a, b) / math.sqrt(2) - LINE / 1.6


def phool(u: float, v: float) -> float:
    # A four-petal flower in the tile centre with a hollow heart.
    x, y = u - 0.5, v - 0.5
    r = math.hypot(x, y)
    theta = math.atan2(y, x)
    petal = r - 0.3 * abs(math.cos(2 * theta)) ** 0.6
    heart = 0.05 - r
    return max(petal, heart)


SKINS: dict[str, Callable[[float, float], float]] = {
    "stripes": stripes,
    "dots": dots,
    "chevrons": chevrons,
    "jaali": jaali,
    "phool": phool,
}


def render(shape: Callable[[float, float], float], size: int, ink: tuple[int, int, int], alpha: float) -> bytes:
    rows = bytearray()
    n = 4
    for py in range(size):
        rows.append(0)
        for px in range(size):
            hits = 0
            for sy in range(n):
                for sx in range(n):
                    u = (px + (sx + 0.5) / n) / size
                    v = (py + (sy + 0.5) / n) / size
                    hits += shape(u, v) <= 0
            a = round(255 * alpha * hits / (n * n))
            rows += bytes((*ink, a))
    return bytes(rows)


def png(size: int, rows: bytes) -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")


def outputs() -> dict[Path, bytes]:
    files: dict[Path, bytes] = {}
    for skin, shape in SKINS.items():
        for scheme, (ink, alpha) in INKS.items():
            for suffix, scale in SCALES.items():
                size = TILE_PT * scale
                files[OUT / f"{skin}-{scheme}{suffix}.png"] = png(size, render(shape, size, ink, alpha))
    return files


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="only compare, write nothing")
    args = parser.parse_args()
    if not OUT.parent.is_dir():
        print("Run from the repo root.", file=sys.stderr)
        return 1
    OUT.mkdir(exist_ok=True)
    stale = 0
    for path, data in outputs().items():
        same = path.exists() and path.read_bytes() == data
        if not same:
            stale += 1
            if args.check:
                print(f"stale: {path}")
            else:
                path.write_bytes(data)
    if args.check:
        print("skin patterns up to date" if stale == 0 else f"{stale} stale pattern(s)")
        return 1 if stale else 0
    print(f"wrote {stale} pattern tile(s) to {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
