# CLAUDE.md

Rules and context for every Claude Code session in this repo. The files imported
below are loaded automatically. Follow them as written.

---

## Project Overview

**QABZA** (قبضہ, "Claim your city"): a mobile game (iOS + Android) where players capture real-world territory by
walking, running or cycling. Capture follows where the player physically travels, not the road map. Two mechanics run
on every activity: **trail capture** buffers the GPS trail into a corridor (20 m wide to start) and **loop capture**
claims the area a closed loop encloses. Ownership is kept internally on a fine grid of small cells, so overlapping
captures become contests instead of whole-polygon steals; players see smooth territory on the map. Launches in
Pakistan first.

**Status**: Steps 1–29b plus 36, 40–50, 52, 53, 54 and 56 are done: recording (background GPS, SQLite-first, upload queue, a live estimate with loops + loop alerts), server
capture in PostGIS (10 m grid, ~10 m corridor, loops, loops closed against own land, one GPS jump forgiven, sprint-safe vehicle checks + a Hybrid (walk + run) type, contest = newest claim wins, pg_cron worker), territory map,
history, inbox, privacy zones + 30-day raw-trail retention, anti-cheat, routes + auto loops + voice directions (spoken turns over music, screen off), progress, social, feed,
seasons, notifications (iPhone: local fallback until a paid Apple account), offline use (cached own data, offline banner,
retry on reconnect) and a crash screen, a forced "Update Qabza" screen for builds under a
server minimum, watch imports (Health Connect, HealthKit), step count (phone sensor; cadence feeds the vehicle check), iOS Live Activity + Android notice with live stats and pace, the "Truck Art" design (R1–R3:
tabs Me · Capture · Social), cloud Supabase (Free, Mumbai, behind a Cloudflare Worker proxy), Google/Apple sign-in,
Sentry and EAS. English only (Urdu strings archived in `apps/mobile/archive/urdu`, not maintained). Owner-only iPhone, Google sign-in and Sentry checks are still open.
What each finished step built is in `docs/build-plan.md`; the next step is in the "Order" table of
`docs/build-plan-2.md`, phase by phase (phase A, its emulator device check and the owner's Phase A review are done; phase B's steps are done, its device check results come later; phase C has started). Git repo on GitHub (`main`). The design is
in `docs/game-design.md` (decided mechanics, PostGIS approach, privacy defaults and the open questions). The `.claude/`
docs and skills came from an earlier project (MacroFix); anything there that names a missing file describes the
intended setup.

**Tech Stack** (planned, confirm when scaffolding): npm workspaces · TypeScript · Vitest · ESLint + Prettier ·
React Native + Expo (Expo Router; a dev build, since native maps and background location don't run in Expo Go) ·
`expo-location` + `expo-task-manager` + `expo-sqlite` for activity recording · Mapbox (`@rnmapbox/maps`) behind a
provider-neutral wrapper · Supabase (Postgres + **PostGIS**, Auth, RLS, pgmq/pg_cron queue; Free plan, Mumbai) where
capture is computed server-side · Sentry (crash reports, EU region) · EAS Build + Update · Hono API if Postgres functions aren't enough (hosting TBD) · EAS builds to the stores. Dev machine is Windows: Android emulator locally, iPhone via
the `ios-unsigned` GitHub Actions workflow + xtool (`/ios-sync`, `/ios-install`) once the repo exists.

**Full plan**: `docs/game-design.md`. Read it when a task touches gameplay, capture, ownership, privacy or
architecture.

---

## Docs

Always loaded:

@.claude/CODING_PRACTICES.md

Read on demand (not loaded, to save tokens):

- `docs/decisions.md`: big owner decisions (scope, order, what moves past launch), dated, pointing to the details.
  Read it before planning or reordering steps.
- `.claude/FEATURE_RULES.md`: per-feature rules (history, anti-cheat, routes, social, seasons, sync, notifications,
  sign-in, crash reports, ...). Read the feature's section before changing it.
- `.claude/ARCHITECTURE_MAP.md`: full directory tree, key files, migration list. Read it (or `graphify query`) when
  locating code. Layout in short: `apps/mobile/src/{app,features/<feature>,components/ui,theme,i18n,lib}`,
  `packages/shared/src`, `supabase/{migrations,tests/database}`, `scripts/` (Python), `docs/`.
- `.claude/QUICK_START.md`: every dev, test, build, database, cloud, emulator, phone and iPhone command, plus the
  `scripts/` list. Read it before running anything beyond the checks below.
- `.claude/skill-guide.md`: which skill and guide to use. Read it before a design, UI, motion, library, review,
  launch or iOS task.

Everyday checks (same as CI): `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`,
`npm run test:db`, `npm run test:integration` (local stack: `npm run db:start`).

---

## Rules

Analyze -> Design -> Develop -> Test

### 1. Keep the docs in sync with the code (mandatory)

Treat doc updates as part of the work. A task isn't finished until its docs are updated.
Do the updates in the same turn the work is completed, without waiting to be asked.

| When this changes... | ...update this |
|---|---|
| Folders or files are added, moved, or removed; a new key file appears | `.claude/ARCHITECTURE_MAP.md` (directory tree + key file locations) |
| A feature sets or changes its own rules | Its section in `.claude/FEATURE_RULES.md` (general rules stay in `CODING_PRACTICES.md`) |
| A dev/test/build/lint/migration command is added or changes | `.claude/QUICK_START.md` |
| Project scope, stack, status, or description changes | The **Project Overview** section above |
| A new coding convention is agreed on or established | `.claude/CODING_PRACTICES.md` |
| A game-design or planning decision changes | `docs/game-design.md` (and tell the user); a big one (scope, order, moved past launch) also gets a row in `docs/decisions.md` |
| A feature or meaningful task is **completed** | Add an entry to `.claude/WORK_LOG.md` |

- Update the **Last Updated** date on any doc you change.
- Keep the docs short. Replace stale content instead of appending, so the always-loaded
  files stay small.
- Never record secrets, keys, or `.env` values in any doc.

### 2. Work log

- `.claude/WORK_LOG.md` is for the user, not loaded into context. Don't read it for
  project context; open it only to add an entry.
- Add an entry only when a feature or task is **done and working**, not while it's in
  progress.
- Format: `- YYYY-MM-DD: <one short sentence of what was built or changed>`.
  Newest entries go at the top, under the current month heading.

### 3. Git

- Claude may commit, push, open PRs and merge them when the user asks for it: one branch per
  step from the latest `main`, and only files the step changed (never the user's unrelated files).
- Graphify changes (`docs/graphify`, its scripts and skill) all go on the one `graphify` branch, the graph as its own
  commit.
- Never force-push, rewrite pushed history, or skip hooks.
- Do merge commits instead of squash merging.

### 4. Knowledge graph

- Once code exists, `docs/graphify/` holds a graphify graph of the project. For "where/how/what connects to X"
  questions, try `graphify query "<question>"` before reading many files.
- The graph is refreshed only through `/update-graphify` (code-only, no LLM), which Claude suggests from time to
  time and runs only when the owner says so. Never run a full `/graphify` rebuild unless the user asks; it costs a
  lot of tokens.

### 5. Scripts for repeated work (save tokens)

- When Claude does the same mechanical task a second time (generating fixtures, checking doc sync, bumping
  versions, summarising test or lint output, scaffolding a feature folder, converting GPX), write a Python script
  for it in `scripts/` and run that from then on instead of redoing it by hand. Add scripts during development too,
  whenever a step creates such a task.
- Before doing a repetitive task, check `scripts/` (and the list in `.claude/QUICK_START.md`) for one that exists.
- Scripts: Python 3.10+, standard library only (no pip installs), `snake_case.py`, a module docstring with purpose and
  usage, `argparse` for options, run from the repo root, exit non-zero on failure, short output (print a summary,
  not whole files). No secrets, no raw coordinates in output. Add each one to `.claude/QUICK_START.md`.
- Scripts handle mechanics only; judgement (reviews, design, capture rules) stays with Claude.
- When asked (or when a workflow clearly repeats: posting, writing titles/descriptions, making images, batch
  exports), list the steps that could become scripts, and only suggest ones that keep the output's quality and speed.

---

**Last Updated**: 2026-12-13
