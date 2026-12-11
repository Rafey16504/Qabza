"""Download the unsigned iPhone .ipa from the newest finished EAS `ios-unsigned` build into .ios-build/, ready for
`xtool install` (.claude/skills/ios-install). An older .ipa already there is kept, renamed to
`Qabza-<short sha of its build>.ipa` when the last download recorded one, else `Qabza-previous.ipa`.

Usage (repo root; `eas login` done):
    python scripts/eas_ios_download.py                 # newest finished ios-unsigned build
    python scripts/eas_ios_download.py --build <id>    # a given build (EAS keeps its files ~14 days on Free)
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOBILE = ROOT / "apps" / "mobile"
OUT_DIR = ROOT / ".ios-build"
IPA = OUT_DIR / "Qabza-Release-unsigned.ipa"
SOURCE = OUT_DIR / "last-download.txt"


def eas_json(args: list[str]) -> object:
    npx = shutil.which("npx") or "npx"
    done = subprocess.run(
        [npx, "eas-cli", *args, "--json"],
        cwd=MOBILE,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if done.returncode != 0:
        sys.exit(f"eas {' '.join(args[:1])} failed (exit {done.returncode}); is `eas login` done?")
    start = min(i for i in (done.stdout.find("{"), done.stdout.find("[")) if i >= 0)
    return json.loads(done.stdout[start:])


def find_build(build_id: str | None) -> dict:
    if build_id:
        build = eas_json(["build:view", build_id])
    else:
        # build:list takes --non-interactive, build:view doesn't.
        builds = eas_json(["build:list", "--platform", "ios", "--build-profile", "ios-unsigned",
                           "--status", "finished", "--limit", "1", "--non-interactive"])
        if not builds:
            sys.exit("No finished ios-unsigned build: run `eas build -p ios --profile ios-unsigned` first.")
        build = builds[0]
    if not isinstance(build, dict) or build.get("status") != "FINISHED":
        sys.exit("That build hasn't finished.")
    return build


def keep_previous() -> None:
    if not IPA.exists():
        return
    old_sha = ""
    if SOURCE.exists():
        for line in SOURCE.read_text(encoding="utf-8").splitlines():
            if line.startswith("commit: "):
                old_sha = line.removeprefix("commit: ")[:7]
    target = OUT_DIR / (f"Qabza-{old_sha}.ipa" if old_sha else "Qabza-previous.ipa")
    target.unlink(missing_ok=True)
    IPA.rename(target)
    print(f"Kept the old .ipa as {target.name}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--build", help="EAS build id (default: newest finished ios-unsigned build)")
    args = parser.parse_args()

    build = find_build(args.build)
    url = (build.get("artifacts") or {}).get("applicationArchiveUrl") or (build.get("artifacts") or {}).get("buildUrl")
    if not url:
        sys.exit("The build has no .ipa attached (its upload step failed?).")

    OUT_DIR.mkdir(exist_ok=True)
    part = OUT_DIR / "download.part"
    # expo.dev refuses urllib's default User-Agent (403).
    request = urllib.request.Request(url, headers={"User-Agent": "eas-ios-download/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=300) as response, part.open("wb") as out:
            shutil.copyfileobj(response, out)
    except OSError as error:
        part.unlink(missing_ok=True)
        sys.exit(f"Download failed: {error}")
    keep_previous()
    part.rename(IPA)

    commit = build.get("gitCommitHash") or ""
    SOURCE.write_text(
        f"build: {build.get('id')}\ncommit: {commit}\nversion: {build.get('appVersion')}\n", encoding="utf-8"
    )
    size_mb = IPA.stat().st_size / 1_000_000
    print(f"{IPA.relative_to(ROOT)} ({size_mb:.0f} MB) from build {build.get('id')}, commit {commit[:7]}, "
          f"app {build.get('appVersion')}")


if __name__ == "__main__":
    main()
