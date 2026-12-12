"""How much a phone lying still wanders, per location source, and what Qabza would count for it.

Polls `adb shell dumpsys location` about once a second and reads each provider's last fix (gps, fused, network).
For every source it prints how far fixes strayed from their median, the raw path length, and the distance the
standing-jitter rule (accuracy clamped to 5-15 m, recorderConfig.jitter*RadiusM / private.jitter_kept) lets through,
next to a flat 5 m step for comparison. Metres only: no coordinates are printed or written.

Leave the phone still (indoors shows the Wi-Fi / cell wander; outdoors raw GPS holds steady) with something asking
for location (Qabza's map or a recording) so the fused fix updates.

Usage (repo root, phone on USB with debugging on):
    python scripts/gps_rest_check.py [--seconds 120] [--serial R5CT...]
"""

from __future__ import annotations

import argparse
import math
import re
import statistics
import subprocess
import sys
import time

FIX = re.compile(r"last location=Location\[(gps|fused|network) (-?[\d.]+),(-?[\d.]+) hAcc=([\d.]+) et=\+(\S+)")
JITTER_MIN_M, JITTER_MAX_M, FLAT_STEP_M, ACCURACY_CUTOFF_M, MAX_SPEED_MPS = 5.0, 15.0, 5.0, 30.0, 12.5
EARTH_M = 6_371_008.8


def sample(seconds: float, serial: str | None) -> dict[str, list[tuple[float, float, float, float]]]:
    adb = ["adb"] + (["-s", serial] if serial else []) + ["shell", "dumpsys", "location"]
    rows: dict[str, list[tuple[float, float, float, float]]] = {"gps": [], "fused": [], "network": []}
    seen: dict[str, str] = {}
    start = time.time()
    while time.time() - start < seconds:
        done = subprocess.run(adb, capture_output=True, text=True)
        if done.returncode != 0:
            sys.exit(f"adb failed: {done.stderr.strip()[:200]}")
        for m in FIX.finditer(done.stdout):
            source, lat, lng, acc, et = m.groups()
            if seen.get(source) == et:
                continue
            seen[source] = et
            rows[source].append((time.time() - start, float(lat), float(lng), float(acc)))
        time.sleep(0.8)
    return rows


def counted_m(points: list[tuple[float, float, float, float]], radius) -> float:
    """Live distance as stats.ts counts it, with `radius(accuracy)` as the standing-jitter step."""
    total, anchor = 0.0, None
    for p in points:
        if p[3] > ACCURACY_CUTOFF_M:
            continue
        if anchor is None:
            anchor = p
            continue
        step = math.hypot(p[1] - anchor[1], p[2] - anchor[2])
        if step < radius(p[3]):
            continue
        if step / max(p[0] - anchor[0], 1e-3) <= MAX_SPEED_MPS:
            total += step
        anchor = p
    return total


def report(source: str, rows: list[tuple[float, float, float, float]]) -> str:
    if len(rows) < 3:
        return f"{source:8} {len(rows)} fixes (too few: is anything asking for location?)"
    lat0 = statistics.median(r[1] for r in rows)
    lng0 = statistics.median(r[2] for r in rows)
    scale = math.pi / 180 * EARTH_M
    pts = [(t, (lng - lng0) * scale * math.cos(math.radians(lat0)), (lat - lat0) * scale, acc) for t, lat, lng, acc in rows]
    strays = sorted(math.hypot(p[1], p[2]) for p in pts)
    path = sum(math.hypot(b[1] - a[1], b[2] - a[2]) for a, b in zip(pts, pts[1:]))
    flat = counted_m(pts, lambda _acc: FLAT_STEP_M)
    jitter = counted_m(pts, lambda acc: min(max(acc, JITTER_MIN_M), JITTER_MAX_M))
    return (
        f"{source:8} {len(pts):4} fixes / {pts[-1][0] - pts[0][0]:.0f} s | from median: median {strays[len(strays) // 2]:.1f} m, "
        f"max {strays[-1]:.1f} m | accuracy median {statistics.median(p[3] for p in pts):.0f} m | raw path {path:.0f} m | "
        f"counted: flat 5 m step {flat:.0f} m, jitter rule {jitter:.0f} m"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--seconds", type=float, default=120, help="how long to sample (default 120)")
    parser.add_argument("--serial", help="adb device serial when more than one is attached")
    args = parser.parse_args()
    rows = sample(args.seconds, args.serial)
    lines = [report(source, points) for source, points in rows.items()]
    print("\n".join(lines))
    if all(len(points) < 3 for points in rows.values()):
        sys.exit(1)


if __name__ == "__main__":
    main()
