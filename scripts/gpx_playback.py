"""Play a GPX route into the Android emulator's GPS in real time (adb emu geo fix), like Extended controls > Routes,
but scriptable, so recording can be tested with the app backgrounded and the screen off.

With --phone it drives a USB phone instead, through an adb shell test provider (mocked fixes, so the server
drops them by design). Put the phone in airplane mode first, so nothing can mix in its real position.

Timing follows the GPX <time> gaps (1 s between fixes when there are no times), divided by --speed.
Prints only a progress summary, never coordinates.

Usage (from the repo root, emulator running):
  python scripts/gpx_playback.py fixtures/gpx/straight-line.gpx
  python scripts/gpx_playback.py fixtures/gpx/closed-loop.gpx --speed 2 --serial emulator-5554
  python scripts/gpx_playback.py fixtures/gpx/figure-eight.gpx --max-s 120     # first two minutes only
  python scripts/gpx_playback.py ROUTE.gpx --phone
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

# Wi-Fi and cell positioning would otherwise leak the phone's real place into the trail.
PHONE_PROVIDERS = ('gps', 'network', 'fused')
NS = {'g': 'http://www.topografix.com/GPX/1/1'}


def read_points(path: Path) -> list[tuple[float, float, float | None]]:
    """(lat, lng, epoch seconds or None) for every trkpt."""
    root = ET.parse(path).getroot()
    points = []
    for pt in root.iterfind('.//g:trkpt', NS):
        t = pt.find('g:time', NS)
        ts = datetime.fromisoformat(t.text.replace('Z', '+00:00')).timestamp() if t is not None and t.text else None
        points.append((float(pt.attrib['lat']), float(pt.attrib['lon']), ts))
    return points


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('gpx', type=Path)
    parser.add_argument('--speed', type=float, default=1.0, help='playback speed multiplier (default 1 = real time)')
    parser.add_argument('--max-s', type=float, default=None, help='stop after this many seconds of route time')
    parser.add_argument('--serial', default=None, help='adb device serial (default: the only emulator)')
    parser.add_argument('--phone', action='store_true', help='play into a real phone via an adb test provider')
    parser.add_argument('--keep-mock', action='store_true',
                        help='with --phone: stay on the last fake position instead of returning to real GPS')
    args = parser.parse_args()

    points = read_points(args.gpx)
    if not points:
        print(f'No track points in {args.gpx}', file=sys.stderr)
        return 1
    adb = ['adb'] + (['-s', args.serial] if args.serial else [])
    providers = adb + ['shell', 'cmd', 'location', 'providers']
    if args.phone:
        subprocess.run(adb + ['shell', 'appops', 'set', 'com.android.shell', 'android:mock_location', 'allow'], check=True)
        for name in PHONE_PROVIDERS:
            subprocess.run(providers + ['add-test-provider', name], check=True)
            subprocess.run(providers + ['set-test-provider-enabled', name, 'true'], check=True)
    t0 = points[0][2]
    start = time.monotonic()
    sent = failed = 0
    for i, (lat, lng, ts) in enumerate(points):
        route_s = (ts - t0) if (ts is not None and t0 is not None) else float(i)
        if args.max_s is not None and route_s > args.max_s:
            break
        delay = start + route_s / args.speed - time.monotonic()
        if delay > 0:
            time.sleep(delay)
        if args.phone:
            fix = ['--location', f'{lat:.7f},{lng:.7f}', '--accuracy', '5']
            script = '; '.join(' '.join(['cmd', 'location', 'providers', 'set-test-provider-location', name, *fix])
                               for name in PHONE_PROVIDERS)
            command = adb + ['shell', script]
        else:
            command = adb + ['emu', 'geo', 'fix', f'{lng:.7f}', f'{lat:.7f}']  # geo fix takes longitude first
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode != 0 or 'KO' in result.stdout:
            failed += 1
        else:
            sent += 1
        if sent and sent % 60 == 0:
            print(f'{sent} fixes sent ({route_s / 60:.0f} min of route)', flush=True)
    if args.phone and not args.keep_mock:
        for name in PHONE_PROVIDERS:
            subprocess.run(providers + ['remove-test-provider', name], check=True)
    print(f'Done: {sent} fixes sent, {failed} failed, {time.monotonic() - start:.0f} s wall time')
    return 0 if failed == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
