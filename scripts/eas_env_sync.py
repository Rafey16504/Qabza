"""Copy the app's public env values into the EAS environments (development / preview / production), or into the
GitHub repository variables the `ios-unsigned` workflow reads (`--github`).

Sources: the linked cloud Supabase project (publishable key, via the Supabase CLI), the API proxy URL below, and
apps/mobile/.env for the
other EXPO_PUBLIC_* names (the Mapbox pk.* token, Google client ids, Sentry DSN). Only public values are synced, as
plain text; secrets (SENTRY_AUTH_TOKEN) are set by the owner with `eas env:create --visibility secret`. Values are
never printed: the output names variables only.

Usage (repo root; Supabase linked, `eas login` done):
    python scripts/eas_env_sync.py                       # all environments
    python scripts/eas_env_sync.py --env production --dry-run
    python scripts/eas_env_sync.py --github [--dry-run]  # repo variables for ios-unsigned (`gh auth login` done)
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOBILE = ROOT / "apps" / "mobile"
ENVIRONMENTS = ("development", "preview", "production")
# Builds reach Supabase only through this Cloudflare Worker (cloudflare/api-proxy/worker.js): Jazz blocks *.supabase.co.
API_PROXY_URL = "https://qabza.abdulrafey16504.workers.dev"
# Taken from apps/mobile/.env when set there (blank = feature off, so the variable is skipped).
FROM_DOTENV = (
    "EXPO_PUBLIC_MAPBOX_TOKEN",
    "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID",
    "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID",
    "EXPO_PUBLIC_APPLE_SIGN_IN",
    "EXPO_PUBLIC_IOS_PUSH",
    "EXPO_PUBLIC_SENTRY_DSN",
)
# Build-time names for Sentry source maps (not secret); the auth token is the owner's to add.
STATIC = {"SENTRY_ORG": "abdul-rafey", "SENTRY_PROJECT": "qabza"}


def npx() -> str:
    found = shutil.which("npx")
    if not found:
        sys.exit("npx not found on PATH")
    return found


def run(args: list[str], cwd: Path, stdin: str | None = None) -> str:
    result = subprocess.run(args, cwd=cwd, input=stdin, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        # stderr can echo a value in a usage error; show only its last line, trimmed.
        last = (result.stderr.strip().splitlines() or ["(no output)"])[-1][:200]
        sys.exit(f"failed: {' '.join(args[:4])} ... ({last})")
    return result.stdout


def read_dotenv(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        values[name.strip()] = value.strip().strip('"').strip("'")
    return values


def supabase_values() -> dict[str, str]:
    ref_file = ROOT / "supabase" / ".temp" / "project-ref"
    if not ref_file.exists():
        sys.exit("Supabase isn't linked: run `npx supabase link --project-ref <ref>` first")
    ref = ref_file.read_text(encoding="utf-8").strip()
    out = run([npx(), "supabase", "projects", "api-keys", "--project-ref", ref, "-o", "json"], ROOT)
    keys = json.loads(out[out.index("[") : out.rindex("]") + 1])
    publishable = next((k for k in keys if k.get("type") == "publishable"), None)
    if not publishable or not publishable.get("api_key"):
        sys.exit("no publishable key found on the linked project")
    return {
        "EXPO_PUBLIC_SUPABASE_URL": API_PROXY_URL,
        "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY": publishable["api_key"],
    }


def sync_github(values: dict[str, str], dry_run: bool) -> None:
    gh = shutil.which("gh")
    if not gh:
        sys.exit("gh not found on PATH")
    public = {name: value for name, value in values.items() if name.startswith("EXPO_PUBLIC_")}
    public.pop("EXPO_PUBLIC_APPLE_SIGN_IN", None)  # the workflow pins it off (free Apple ID)
    public.pop("EXPO_PUBLIC_IOS_PUSH", None)  # same: no APNs on a free Apple ID
    for name, value in public.items():
        if not dry_run:
            run([gh, "variable", "set", name], ROOT, stdin=value)  # value via stdin, never in argv
    print(f"github: {'would set' if dry_run else 'set'} {', '.join(sorted(public))}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--env", choices=ENVIRONMENTS, action="append", help="limit to one environment (repeatable)")
    parser.add_argument("--github", action="store_true", help="set GitHub repo variables (EXPO_PUBLIC_* only)")
    parser.add_argument("--dry-run", action="store_true", help="list what would be set, change nothing")
    args = parser.parse_args()

    dotenv = read_dotenv(MOBILE / ".env")
    values = supabase_values()
    values.update({name: dotenv[name] for name in FROM_DOTENV if dotenv.get(name)})
    values.update(STATIC)
    if not values.get("EXPO_PUBLIC_MAPBOX_TOKEN", "").startswith("pk."):
        sys.exit("EXPO_PUBLIC_MAPBOX_TOKEN in apps/mobile/.env must be a public pk.* token")

    if args.github:
        sync_github(values, args.dry_run)
        return
    environments = args.env or list(ENVIRONMENTS)
    for env in environments:
        for name, value in values.items():
            if not args.dry_run:
                run(
                    [npx(), "eas-cli@latest", "env:create", "--name", name, "--value", value,
                     "--environment", env, "--visibility", "plaintext", "--type", "string",
                     "--scope", "project", "--force", "--non-interactive"],
                    MOBILE,
                )
        print(f"{env}: {'would set' if args.dry_run else 'set'} {', '.join(sorted(values))}")


if __name__ == "__main__":
    main()
