"""Turn **marked** text into Unicode sans-serif bold for LinkedIn posts.

LinkedIn has no formatting, so post text uses real Unicode bold letters (they survive a paste). Write the draft with
**double stars** around the bold parts; this prints (or writes) the same text with those parts converted and the
stars removed. Letters A-Z, a-z and digits 0-9 are converted; everything else is kept as is.

Usage (from the repo root):
    python scripts/unicode_bold.py draft.md                 # print the result
    python scripts/unicode_bold.py draft.md -o post.txt     # write it to a file (UTF-8)
    python scripts/unicode_bold.py --text "**Hi** there"    # convert a string
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

BOLD_UPPER = 0x1D5D4  # MATHEMATICAL SANS-SERIF BOLD CAPITAL A
BOLD_LOWER = 0x1D5EE  # MATHEMATICAL SANS-SERIF BOLD SMALL A
BOLD_DIGIT = 0x1D7EC  # MATHEMATICAL SANS-SERIF BOLD DIGIT ZERO


def bold_char(ch: str) -> str:
    if "A" <= ch <= "Z":
        return chr(BOLD_UPPER + ord(ch) - ord("A"))
    if "a" <= ch <= "z":
        return chr(BOLD_LOWER + ord(ch) - ord("a"))
    if "0" <= ch <= "9":
        return chr(BOLD_DIGIT + ord(ch) - ord("0"))
    return ch


def convert(text: str) -> str:
    return re.sub(r"\*\*(.+?)\*\*", lambda m: "".join(bold_char(c) for c in m.group(1)), text, flags=re.S)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("source", nargs="?", help="draft file with **bold** marks")
    parser.add_argument("--text", help="convert this string instead of a file")
    parser.add_argument("-o", "--out", help="write the result here instead of printing it")
    args = parser.parse_args()

    if args.text is not None:
        raw = args.text
    elif args.source:
        path = Path(args.source)
        if not path.is_file():
            print(f"not found: {path}", file=sys.stderr)
            return 1
        raw = path.read_text(encoding="utf-8")
    else:
        parser.print_usage(sys.stderr)
        return 1

    result = convert(raw)
    if "**" in result:
        print("warning: an unmatched ** is left in the text", file=sys.stderr)
    if args.out:
        Path(args.out).write_text(result, encoding="utf-8")
        print(f"wrote {args.out} ({len(result)} characters)")
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(result)
    return 0


if __name__ == "__main__":
    sys.exit(main())
