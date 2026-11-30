# Quick Start Commands

Run from the repo root. Replace sections with real commands as each part is set up (CLAUDE.md rule 1).

---

## Setup

Node **26 LTS** (pinned to 26.13.1 in `.nvmrc` and package.json `volta`; `engines` allows any 26.x). Docker Desktop
is needed from step 3 (local Supabase).

```bash
npm install                      # all workspaces (apps/*, packages/*)
cp apps/mobile/.env.example apps/mobile/.env   # app env (Expo reads it from apps/mobile); never commit
```

## Checks (same as CI)

```bash
npm run typecheck                # root configs + every workspace's own typecheck
npm run lint                     # ESLint flat config, type-checked (typescript-eslint strict)
npm run format:check             # Prettier (npm run format to fix); *.md and .claude/ are skipped
npm test                         # Vitest across workspaces (npm run test:watch for watch mode)
```

Add a dependency to one workspace: `npm install <pkg> -w @qabza/shared`. In the app, use
`cd apps/mobile && npx expo install <pkg>` so versions match the Expo SDK.

## Mobile app (Expo dev build, not Expo Go)

```bash
npm run android                  # prebuild + compile + install the dev build on the running emulator/device
npm run dev:mobile               # Metro for the installed dev build (after the first `npm run android`)
```
Native code changes (new native package, config plugin, app.config.ts) need `npm run android` again; JS changes only
need Metro. `apps/mobile/android/` is generated (gitignored); delete it to force a clean prebuild. First build takes ~15 min.

**Windows "Filename longer than 260 characters" (ninja)**: enable long paths (`LongPathsEnabled=1`) *and* replace
`%LOCALAPPDATA%\Android\Sdk\cmake\3.22.1\bin\ninja.exe` with ninja ≥ 1.12 (github.com/ninja-build/ninja releases;
the bundled 1.10.2 ignores long paths). Done on this PC (old one kept as `ninja.exe.bak`).

## Scripts (`scripts/`, Python 3.10+, stdlib only)

Repeated mechanical tasks live here as scripts (CLAUDE.md rule 5). Run with `python scripts/<name>.py --help`.
None yet; add a line per script: `python scripts/<name>.py   # what it does`.

## Coming in later steps

```bash
npm run db:start                 # step 3: local Supabase stack with PostGIS
npx supabase migration new <name>   # new migration (never hand-name it)
npm run test:db                  # step 3: pgTAP tests
```

## Android emulator

```bash
emulator -list-avds              # list virtual devices
emulator -avd <name>             # boot one (leave it running)
adb devices                      # should list emulator-5554 as "device"
adb emu geo fix <lng> <lat>      # set a fake GPS position (test capture by sending a series of these)
```
From the emulator, reach host services at `10.0.2.2`. The emulator's Extended controls > Location can also play
back a GPX/KML route, useful for testing trail and loop capture.

## iPhone (no Mac)

Once the `ios-unsigned` workflow exists: `/ios-sync` checks iOS parity and Apple's rules, `/ios-install`
gives the install steps (GitHub macOS runner builds, xtool in WSL signs with a free Apple ID).

---

**Last Updated**: 2026-11-30
