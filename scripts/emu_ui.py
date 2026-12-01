"""Drive the Android emulator UI by accessibility label (for manual flow checks without screenshots).

Usage (repo root, emulator running):
  python scripts/emu_ui.py list                  # visible labels/texts with their centre points
  python scripts/emu_ui.py tap "Send code"       # tap the first element whose text/label matches exactly
  python scripts/emu_ui.py type "Email" "a@b.co" # tap the field, then type text into it
  python scripts/emu_ui.py screenshot out.png    # save a screenshot
Exit code 1 if the element isn't on screen.
"""

import argparse
import re
import subprocess
import sys
import time

NODE = re.compile(r'<node [^>]*?(?:text|content-desc)="([^"]+)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')
NODE_ALT = re.compile(r'<node [^>]*?content-desc="([^"]+)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')


def adb(*args: str) -> bytes:
    return subprocess.run(["adb", *args], check=True, capture_output=True).stdout


def elements() -> list[tuple[str, int, int]]:
    adb("shell", "uiautomator", "dump", "/sdcard/qabza_ui.xml")
    xml = adb("exec-out", "cat", "/sdcard/qabza_ui.xml").decode("utf-8", "replace")
    found: list[tuple[str, int, int]] = []
    for pattern in (NODE, NODE_ALT):
        for m in pattern.finditer(xml):
            label = m.group(1)
            x1, y1, x2, y2 = (int(v) for v in m.groups()[1:])
            entry = (label, (x1 + x2) // 2, (y1 + y2) // 2)
            if entry not in found:
                found.append(entry)
    return found


def tap(label: str, last: bool = False) -> None:
    matches = elements()
    for text, x, y in reversed(matches) if last else matches:
        if text == label:
            adb("shell", "input", "tap", str(x), str(y))
            return
    print(f"not on screen: {label}")
    sys.exit(1)


def main() -> None:
    # Labels can be Urdu; a Windows console (cp1252) would crash printing them.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list")
    tap_p = sub.add_parser("tap")
    tap_p.add_argument("label")
    type_p = sub.add_parser("type")
    type_p.add_argument("label")
    type_p.add_argument("text")
    shot = sub.add_parser("screenshot")
    shot.add_argument("path")
    args = parser.parse_args()

    if args.cmd == "list":
        for text, x, y in elements():
            print(f"{text[:60]!r} @ {x},{y}")
    elif args.cmd == "tap":
        tap(args.label)
    elif args.cmd == "type":
        tap(args.label, last=True)  # a field's visible label comes before its input in the tree
        time.sleep(1)  # let the keyboard attach before typing
        adb("shell", "input", "text", args.text.replace(" ", "%s"))
    elif args.cmd == "screenshot":
        with open(args.path, "wb") as f:
            f.write(adb("exec-out", "screencap", "-p"))
        print(f"saved {args.path}")


if __name__ == "__main__":
    main()
