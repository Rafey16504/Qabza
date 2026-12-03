"""Drive the Android emulator UI by accessibility label (for manual flow checks without screenshots).

Usage (repo root, emulator running):
  python scripts/emu_ui.py list                  # visible labels/texts with their centre points
  python scripts/emu_ui.py tap "Send code"       # tap the first element whose text/label matches exactly
  python scripts/emu_ui.py type "Email" "a@b.co" # tap the field, then type text into it
  python scripts/emu_ui.py screenshot out.png    # save a screenshot
  python scripts/emu_ui.py wait "Map" "Retry"     # wait until one of these shows (--timeout s)
  python scripts/emu_ui.py sign-in a@b.co        # LOCAL stack: English welcome -> code from Mailpit -> signed in
Exit code 1 if the element isn't on screen.
"""

import argparse
import json
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime

MAILPIT = "http://127.0.0.1:54324"

NODE = re.compile(r'<node [^>]*?(?:text|content-desc)="([^"]+)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')
NODE_ALT = re.compile(r'<node [^>]*?content-desc="([^"]+)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')


def adb(*args: str) -> bytes:
    return subprocess.run(["adb", *args], check=True, capture_output=True).stdout


def dump_xml() -> str:
    # uiautomator answers "could not get idle state" while something animates (the recording puck) and leaves the
    # previous file in place, so delete it first and never read a stale screen.
    for _ in range(3):
        adb("shell", "rm", "-f", "/sdcard/qabza_ui.xml")
        subprocess.run(["adb", "shell", "uiautomator", "dump", "/sdcard/qabza_ui.xml"], capture_output=True)
        xml = adb("exec-out", "cat", "/sdcard/qabza_ui.xml").decode("utf-8", "replace")
        if xml.startswith("<?xml"):
            return xml
        time.sleep(1)
    print("screen never went idle (an animation is running): use `screenshot` instead")
    sys.exit(2)


def elements() -> list[tuple[str, int, int]]:
    xml = dump_xml()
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


def wait_for(labels: list[str], timeout_s: float) -> str:
    """Poll the screen until one of the labels shows; return it (exit 1 on timeout)."""
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        shown = {text for text, _, _ in elements()}
        for label in labels:
            if label in shown:
                return label
        time.sleep(1.5)
    print(f"timed out waiting for: {', '.join(labels)}")
    sys.exit(1)


def latest_code(email: str, since: float) -> str:
    """The 6-digit code in the newest local Mailpit message to `email` received after `since`."""
    deadline = time.monotonic() + 30
    query = urllib.parse.quote(f"to:{email}")
    while time.monotonic() < deadline:
        with urllib.request.urlopen(f"{MAILPIT}/api/v1/search?query={query}&limit=1") as r:
            messages = json.load(r).get("messages", [])
        if messages and parse_time(messages[0]["Created"]) > since:
            with urllib.request.urlopen(f"{MAILPIT}/api/v1/message/{messages[0]['ID']}") as r:
                found = re.search(r"\b\d{6}\b", json.load(r)["Text"])
            if found:
                return found.group(0)
        time.sleep(1.5)
    print("no sign-in code arrived in Mailpit")
    sys.exit(1)


def parse_time(stamp: str) -> float:
    return datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp()


def type_into(label: str, text: str) -> None:
    tap(label, last=True)  # a field's visible label comes before its input in the tree
    time.sleep(1)  # let the keyboard attach before typing
    adb("shell", "input", "text", text.replace(" ", "%s"))


def sign_in(email: str) -> None:
    """From the English welcome screen: email code sign-in through the local Mailpit (LOCAL stack only)."""
    tap("Sign in")  # the welcome screen's "Already playing? Sign in" link
    wait_for(["Email"], 15)
    type_into("Email", email)
    sent_at = time.time() - 2
    tap("Send code")
    wait_for(["6-digit code"], 20)
    type_into("6-digit code", latest_code(email, sent_at))
    tap("Sign in")
    print("signed in")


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
    wait_p = sub.add_parser("wait")
    wait_p.add_argument("labels", nargs="+")
    wait_p.add_argument("--timeout", type=float, default=30)
    sign_p = sub.add_parser("sign-in")
    sign_p.add_argument("email")
    args = parser.parse_args()

    if args.cmd == "list":
        for text, x, y in elements():
            print(f"{text[:60]!r} @ {x},{y}")
    elif args.cmd == "tap":
        tap(args.label)
    elif args.cmd == "type":
        type_into(args.label, args.text)
    elif args.cmd == "wait":
        print(f"shown: {wait_for(args.labels, args.timeout)}")
    elif args.cmd == "sign-in":
        sign_in(args.email)
    elif args.cmd == "screenshot":
        with open(args.path, "wb") as f:
            f.write(adb("exec-out", "screencap", "-p"))
        print(f"saved {args.path}")


if __name__ == "__main__":
    main()
