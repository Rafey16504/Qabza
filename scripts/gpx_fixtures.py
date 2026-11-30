"""Generate the synthetic GPX route fixtures in fixtures/gpx/ (deterministic, 1 fix per second).

Routes are drawn geometrically around public places in Lahore; none is anyone's real trail.
  straight-line.gpx  walk, 1.4 m/s, ~1 km due north-east along a straight line (12 min)
  closed-loop.gpx    run, 3.0 m/s, one lap of a 300 m-radius circle centred on Model Town Park (~10.5 min)
  figure-eight.gpx   walk, 1.4 m/s, a figure-eight (lemniscate) over Racecourse / Jilani Park (~15.6 min)

Used for emulator playback (Extended controls > Location > Routes > import GPX) and, later, capture tests.

Usage (from the repo root):
  python scripts/gpx_fixtures.py               # write all fixtures to fixtures/gpx/
  python scripts/gpx_fixtures.py --out DIR     # write elsewhere
"""

from __future__ import annotations

import argparse
import math
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

EARTH_RADIUS_M = 6_371_008.8
START = datetime(2026, 12, 1, 6, 0, 0, tzinfo=timezone.utc)  # 11:00 in Lahore


def offset(lat: float, lng: float, north_m: float, east_m: float) -> tuple[float, float]:
    """Move a point by metres north/east (small-distance approximation, fine for fixtures)."""
    dlat = math.degrees(north_m / EARTH_RADIUS_M)
    dlng = math.degrees(east_m / (EARTH_RADIUS_M * math.cos(math.radians(lat))))
    return lat + dlat, lng + dlng


def sample_path(path, length_m: float, speed_mps: float) -> list[tuple[float, float]]:
    """Sample path(s) for s in [0, length_m] once per second at a constant speed. path returns (north_m, east_m)."""
    steps = int(length_m / speed_mps)
    return [path(min(length_m, i * speed_mps)) for i in range(steps + 1)]


def arc_length(path, total: float, n: int = 20_000) -> float:
    pts = [path(total * i / n) for i in range(n + 1)]
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


def reparametrise(param_path, t_max: float, n: int = 20_000):
    """Turn a path over parameter t into one over arc length s (lookup table + interpolation)."""
    ts = [t_max * i / n for i in range(n + 1)]
    pts = [param_path(t) for t in ts]
    cum = [0.0]
    for a, b in zip(pts, pts[1:]):
        cum.append(cum[-1] + math.dist(a, b))

    def by_length(s: float) -> tuple[float, float]:
        lo, hi = 0, n
        while lo < hi:
            mid = (lo + hi) // 2
            if cum[mid] < s:
                lo = mid + 1
            else:
                hi = mid
        i = max(1, lo)
        seg = cum[i] - cum[i - 1] or 1.0
        f = (s - cum[i - 1]) / seg
        (n0, e0), (n1, e1) = pts[i - 1], pts[i]
        return n0 + (n1 - n0) * f, e0 + (e1 - e0) * f

    return by_length, cum[-1]


def straight_line():
    centre = (31.5160, 74.3420)  # Gulberg, Lahore
    length = 1000.0
    bearing = math.radians(45)
    path = lambda s: (s * math.cos(bearing), s * math.sin(bearing))
    return centre, sample_path(path, length, 1.4), 'Straight line (walk)'


def closed_loop():
    centre = (31.4835, 74.3240)  # Model Town Park, Lahore
    radius = 300.0
    # Starts on the west edge and goes clockwise; the last fix lands back on the first.
    path = lambda s: (radius * math.sin(s / radius), -radius * math.cos(s / radius))
    return centre, sample_path(path, 2 * math.pi * radius, 3.0), 'Closed loop (run)'


def figure_eight():
    centre = (31.5300, 74.3330)  # Racecourse Park (Jilani Park), Lahore
    a = 250.0

    def lemniscate(t: float) -> tuple[float, float]:
        d = 1 + math.sin(t) ** 2
        return a * math.sin(t) * math.cos(t) / d, a * math.cos(t) / d

    path, length = reparametrise(lemniscate, 2 * math.pi)
    return centre, sample_path(path, length, 1.4), 'Figure-eight (walk)'


def to_gpx(name: str, centre: tuple[float, float], offsets: list[tuple[float, float]]) -> str:
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<gpx version="1.1" creator="qabza scripts/gpx_fixtures.py" xmlns="http://www.topografix.com/GPX/1/1">',
        f'  <trk><name>{name}</name><trkseg>',
    ]
    for i, (north, east) in enumerate(offsets):
        lat, lng = offset(*centre, north, east)
        ts = (START + timedelta(seconds=i)).strftime('%Y-%m-%dT%H:%M:%SZ')
        lines.append(f'    <trkpt lat="{lat:.7f}" lon="{lng:.7f}"><time>{ts}</time></trkpt>')
    lines += ['  </trkseg></trk>', '</gpx>', '']
    return '\n'.join(lines)


FIXTURES = {
    'straight-line.gpx': straight_line,
    'closed-loop.gpx': closed_loop,
    'figure-eight.gpx': figure_eight,
}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', default='fixtures/gpx', help='output directory (default: fixtures/gpx)')
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for filename, build in FIXTURES.items():
        centre, offsets, name = build()
        (out / filename).write_text(to_gpx(name, centre, offsets), encoding='utf-8', newline='\n')
        length = sum(math.dist(a, b) for a, b in zip(offsets, offsets[1:]))
        print(f'{filename}: {len(offsets)} fixes, {length:.0f} m, {len(offsets) / 60:.1f} min')
    return 0


if __name__ == '__main__':
    sys.exit(main())
