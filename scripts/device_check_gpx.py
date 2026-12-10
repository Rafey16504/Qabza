"""Generate the extra GPX routes a phase device check plays on the emulator (synthetic, deterministic, 1 fix/s).

Built from the same helpers and places as scripts/gpx_fixtures.py, so no route is anyone's real trail.
  loop-half-1 / loop-half-2      closed-loop.gpx split in two at the far side (pause in the app between them)
  loop-half-2-far                the second half starting 100 m further along (resume away from the pause)
  loop-twice                     two laps of closed-loop.gpx (one loop alert expected)
  small-loop                     a 60 m-radius loop at walking pace (~4.5 min, ~1.1 ha)
  loop-tail                      a 200 m tail walked into closed-loop.gpx, then the lap
  stand-still                    120 s of 1-2 m jitter around one spot
  walk-with-wait / walk-no-wait  300 m straight walks, one with a 120 s jittery wait halfway (different places)
  square-<k>-3sides              three sides (east, north, west) of a 200 m square, walk speed
  square-<k>-close[-short25|-short60]  the missing south side from the open corner (to the start, or stopping short)
  bigsquare-3sides / -close-short25  a 400 m square (a 100 m privacy zone fits inside), closed 25 m short
  square-<k>-cross               a second player's 300 m walk south→north across the square's east side
  cross-strip / cross-edge       a second player's walks through the middle of, and along the edge of, closed-loop

Usage (repo root): python scripts/device_check_gpx.py [--out DIR]   (default example/device-check, gitignored)
Then: python scripts/gpx_playback.py example/device-check/<file>.gpx
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gpx_fixtures import closed_loop, offset, sample_path, to_gpx  # noqa: E402

WALK_MPS = 1.4
LOOP_MPS = 3.0
LOOP_RADIUS_M = 300.0
SQUARE_M = 200.0
# Square centres: places in Lahore away from the other fixtures (one square per check, so earlier land never helps).
SQUARE_CENTRES = [
    (31.4700, 74.2700), (31.4100, 74.2650), (31.4750, 74.4100), (31.3650, 74.1850), (31.4400, 74.3600), (31.3900, 74.3300),
]


def jitter(n: int, seed: int, amp_m: float = 1.5) -> list[tuple[float, float]]:
    """Deterministic small wobble (a cheap LCG, no random module state)."""
    out, x = [], seed
    for _ in range(n):
        x = (1103515245 * x + 12345) % 2**31
        a = (x % 6283) / 1000
        r = amp_m * ((x >> 8) % 1000) / 1000
        out.append((r * math.sin(a), r * math.cos(a)))
    return out


def loop_pos(s: float) -> tuple[float, float]:
    return LOOP_RADIUS_M * math.sin(s / LOOP_RADIUS_M), -LOOP_RADIUS_M * math.cos(s / LOOP_RADIUS_M)


def loop_part(s0: float, s1: float) -> list[tuple[float, float]]:
    return sample_path(lambda s: loop_pos(s0 + s), s1 - s0, LOOP_MPS)


def leg(a: tuple[float, float], b: tuple[float, float], mps: float = WALK_MPS) -> list[tuple[float, float]]:
    length = math.dist(a, b)
    return sample_path(lambda s: (a[0] + (b[0] - a[0]) * s / length, a[1] + (b[1] - a[1]) * s / length), length, mps)


def build() -> dict[str, tuple[tuple[float, float], list[tuple[float, float]], str]]:
    centre, _, _ = closed_loop()
    lap = 2 * math.pi * LOOP_RADIUS_M
    half = lap / 2
    routes = {
        'loop-half-1': (centre, loop_part(0, half), 'Loop first half'),
        'loop-half-2': (centre, loop_part(half, lap), 'Loop second half'),
        'loop-half-2-far': (centre, loop_part(half + 100, lap), 'Loop second half, 100 m on'),
        'loop-twice': (centre, loop_part(0, lap) + loop_part(0, lap)[1:], 'Loop twice'),
    }
    west = loop_pos(0)
    tail_start = (west[0], west[1] - 200)
    routes['loop-tail'] = (centre, leg(tail_start, west, LOOP_MPS) + loop_part(0, lap)[1:], 'Loop with a tail')
    routes['cross-strip'] = (centre, leg((-LOOP_RADIUS_M - 60, 20), (LOOP_RADIUS_M + 60, 20)), 'Strip across the loop')
    routes['cross-edge'] = (
        centre,
        sample_path(lambda s: ((LOOP_RADIUS_M + 6) * math.sin(s / (LOOP_RADIUS_M + 6)),
                               -(LOOP_RADIUS_M + 6) * math.cos(s / (LOOP_RADIUS_M + 6))), 500, WALK_MPS),
        'Walk along the loop edge',
    )

    small = 60.0
    routes['small-loop'] = (
        (31.5200, 74.3480),  # Gulberg, away from the other routes
        sample_path(lambda s: (small * math.sin(s / small), -small * math.cos(s / small)), 2 * math.pi * small, WALK_MPS),
        'Small loop (walk)',
    )

    spot = (31.4950, 74.3700)  # Cavalry Ground
    routes['stand-still'] = (spot, jitter(120, 7), 'Standing still')
    wait_at = (31.5050, 74.3550)
    walk1 = leg((0, 0), (150, 0))
    walk2 = leg((150, 0), (300, 0))
    routes['walk-with-wait'] = (
        wait_at, walk1 + [(150 + n, e) for n, e in jitter(120, 11)] + walk2[1:], 'Walk with a 2 min wait')
    routes['walk-no-wait'] = ((31.5100, 74.3550), walk1 + walk2[1:], 'Walk without a wait')

    h = SQUARE_M / 2
    sw, se, ne, nw = (-h, -h), (-h, h), (h, h), (h, -h)
    for k, c in enumerate(SQUARE_CENTRES, start=1):
        routes[f'square-{k}-3sides'] = (c, leg(sw, se) + leg(se, ne)[1:] + leg(ne, nw)[1:], f'Square {k}: three sides')
        routes[f'square-{k}-close'] = (c, leg(nw, sw), f'Square {k}: closing side')
        routes[f'square-{k}-close-short25'] = (c, leg(nw, (-h + 25, -h)), f'Square {k}: closing side, 25 m short')
        routes[f'square-{k}-close-short60'] = (c, leg(nw, (-h + 60, -h)), f'Square {k}: closing side, 60 m short')
        routes[f'square-{k}-cross'] = (c, leg((-h - 50, h - 40), (h + 50, h + 40)), f'Square {k}: crossing walk')
    # A 400 m square: a 100 m privacy zone (the smallest) fits inside it with room to spare.
    b = 200.0
    bsw, bse, bne, bnw = (-b, -b), (-b, b), (b, b), (b, -b)
    big = (31.4200, 74.3000)
    routes['bigsquare-3sides'] = (big, leg(bsw, bse) + leg(bse, bne)[1:] + leg(bne, bnw)[1:], 'Big square: three sides')
    routes['bigsquare-close-short25'] = (big, leg(bnw, (-b + 25, -b)), 'Big square: closing side, 25 m short')
    return routes


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', default='example/device-check', help='output directory (gitignored by default)')
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    routes = build()
    for name, (centre, offsets, title) in routes.items():
        (out / f'{name}.gpx').write_text(to_gpx(title, centre, offsets), encoding='utf-8', newline='\n')
    print(f'{len(routes)} routes written to {out}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
