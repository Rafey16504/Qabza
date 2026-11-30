# Quick Start Commands

Nothing is scaffolded yet, so no project commands exist. Replace this file's sections with real commands as each
part is set up (CLAUDE.md rule 1).

---

## Expected setup (once scaffolded)

Requires Node 22+ and Docker Desktop (local Supabase). Run from the repo root.

```bash
npm install                      # all workspaces
npm run dev:mobile               # Metro for the Expo dev build (maps + background location need a dev build, not Expo Go)
npm run db:start                 # local Supabase stack with PostGIS
npx supabase migration new <name>   # new migration (never hand-name it)
npm run test:db                  # pgTAP tests
npm run typecheck && npm test && npm run lint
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

Once the repo and the `ios-unsigned` workflow exist: `/ios-sync` checks iOS parity and Apple's rules, `/ios-install`
gives the install steps (GitHub macOS runner builds, xtool in WSL signs with a free Apple ID).

---

**Last Updated**: 2026-11-30
