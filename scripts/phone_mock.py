"""Prepare a USB phone for a simulated (mock GPS) recording, and put it back afterwards.

`prep` runs after the app has loaded its map online: airplane mode on, Wi-Fi / Bluetooth positioning off, then the
Location switch off and on again, which drops the cached real fix that would otherwise become the trail's first point.
NOT reliable: on the S22 the real position still reached a recording (2026-12-09). Prefer the emulator.
It leaves Location ON (with it off Android delivers no fixes, mocked ones included).
`restore` stops the app (and so its location service), removes the mock providers and undoes the settings.

Usage (repo root, one phone attached; steps in .claude/QUICK_START.md):
  python scripts/phone_mock.py prep
  python scripts/gpx_playback.py ROUTE.gpx --phone --keep-mock   # start this before pressing Start in the app
  python scripts/phone_mock.py restore --package com.qabza.app.shots
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import time

PROVIDERS = ('gps', 'network', 'fused')


def shell(command: str, serial: str | None, required: bool = True) -> str:
    adb = ['adb'] + (['-s', serial] if serial else [])
    result = subprocess.run(adb + ['shell', command], capture_output=True, text=True)
    if required and result.returncode != 0:
        sys.exit(f'adb shell failed: {command}\n{result.stderr.strip()}')
    return result.stdout.strip()


def prep(serial: str | None) -> None:
    shell('cmd connectivity airplane-mode enable', serial)
    shell('cmd wifi set-scan-always-available disabled', serial)
    shell('cmd bluetooth_manager disable', serial, required=False)
    shell('svc power stayon usb', serial)
    shell('cmd location set-location-enabled false', serial)
    time.sleep(5)
    shell('cmd location set-location-enabled true', serial)
    print('Ready: offline, Location on. Close any "No location access" dialog, then start the playback.')


def restore(serial: str | None, package: str) -> None:
    # The app first: a running recording would pick up the real position once the mocks are gone.
    shell(f'am force-stop {package}', serial)
    for name in PROVIDERS:
        shell(f'cmd location providers remove-test-provider {name}', serial, required=False)
    shell('appops set com.android.shell android:mock_location default', serial)
    shell('cmd connectivity airplane-mode disable', serial)
    shell('cmd wifi set-scan-always-available enabled', serial)
    shell('cmd bluetooth_manager enable', serial, required=False)
    shell('svc power stayon false', serial)
    # Android can relaunch a recording app to deliver a location update, so stop it once more.
    shell(f'am force-stop {package}', serial)
    if shell(f'pidof {package}', serial, required=False):
        sys.exit(f'{package} is still running')
    print(f'Restored: {package} stopped, mock providers removed, airplane mode off.')


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('step', choices=('prep', 'restore'))
    parser.add_argument('--package', default='com.qabza.app.shots', help='app to stop on restore')
    parser.add_argument('--serial', default=None, help='adb device serial (default: the only device)')
    args = parser.parse_args()
    if args.step == 'prep':
        prep(args.serial)
    else:
        restore(args.serial, args.package)
    return 0


if __name__ == '__main__':
    sys.exit(main())
