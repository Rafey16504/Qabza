"""Set (or show) the lowest app version each platform may run, and its store link (step 56).

Builds under the minimum show only the "Update Qabza" screen and can't upload trails (upload_activity answers QB426;
their unsent activities stay on the phone and upload after the update). Raise it by hand only when a build must
replace the old ones: never for a JS-only or small build. Only builds from step 56 on have the check.

Talks to the local stack by default; --cloud runs it on the linked cloud project (`supabase db query --remote`).

Usage (from the repo root):
  python scripts/set_min_app_version.py --show
  python scripts/set_min_app_version.py --platform android --min 0.9.1
  python scripts/set_min_app_version.py --platform both --min 0.9.1 --cloud
  python scripts/set_min_app_version.py --platform android --store-url https://play.google.com/store/apps/details?id=com.qabza.app --cloud
  python scripts/set_min_app_version.py --platform ios --store-url "" --cloud     # clear the link
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys

VERSION = re.compile(r"^\d{1,4}\.\d{1,4}\.\d{1,4}$")
SHOW_SQL = "select platform, min_version, store_url, updated_at from private.app_min_versions order by platform"


def sql_literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def update_sql(platforms: list[str], min_version: str | None, store_url: str | None) -> str:
    sets = []
    if min_version is not None:
        sets.append(f"min_version = {sql_literal(min_version)}")
    if store_url is not None:
        sets.append(f"store_url = {sql_literal(store_url)}")
    sets.append("updated_at = now()")
    names = ", ".join(sql_literal(p) for p in platforms)
    # One statement per call (db query prepares it), returning the rows it changed.
    return (f"update private.app_min_versions set {', '.join(sets)} where platform in ({names}) "
            "returning platform, min_version, store_url, updated_at")


def run(sql: str, cloud: bool) -> int:
    # npx.cmd directly (no shell), so a store link's % or & never reaches cmd.exe.
    npx = "npx.cmd" if sys.platform == "win32" else "npx"
    cmd = [npx, "supabase", "db", "query", "--output-format", "json"] + (["--remote"] if cloud else []) + [sql]
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    try:
        answer = json.loads(result.stdout)
    except json.JSONDecodeError:
        answer = None
    if result.returncode != 0 or not isinstance(answer, dict) or "rows" not in answer:
        message = answer.get("error", {}).get("message") if isinstance(answer, dict) else None
        print(message or "supabase db query failed (is the stack running / the project linked?)", file=sys.stderr)
        return result.returncode or 1
    print(f"{'platform':<9} {'min':<10} {'updated (UTC)':<20} store link")
    for row in sorted(answer["rows"], key=lambda r: r["platform"]):
        updated = str(row["updated_at"])[:19].replace("T", " ")
        print(f"{row['platform']:<9} {row['min_version']:<10} {updated:<20} {row['store_url'] or '(none)'}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--platform", choices=["android", "ios", "both"])
    parser.add_argument("--min", dest="min_version", help="lowest version allowed, x.y.z (0.0.0 = no minimum)")
    parser.add_argument("--store-url", help="https store page, or '' to clear it")
    parser.add_argument("--show", action="store_true", help="print the current values and change nothing")
    parser.add_argument("--cloud", action="store_true", help="the linked cloud project instead of the local stack")
    args = parser.parse_args()

    if args.show:
        return run(SHOW_SQL, args.cloud)
    if not args.platform or (args.min_version is None and args.store_url is None):
        parser.error("give --platform and at least one of --min / --store-url (or --show)")
    if args.min_version is not None and not VERSION.match(args.min_version):
        parser.error("--min must be x.y.z, e.g. 0.9.1")
    if args.store_url and not args.store_url.startswith("https://"):
        parser.error("--store-url must start with https:// (or be '' to clear it)")
    platforms = ["android", "ios"] if args.platform == "both" else [args.platform]
    return run(update_sql(platforms, args.min_version, args.store_url), args.cloud)


if __name__ == "__main__":
    sys.exit(main())
