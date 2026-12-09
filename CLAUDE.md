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

**Status**: Steps 1–25 done: npm-workspaces monorepo (Node 26 LTS, TypeScript 6 strict, ESLint, Prettier, Vitest,
CI), `packages/shared`, and `apps/mobile` (Expo SDK 58 dev build, Expo Router with Map / Record / Profile placeholder
tabs, running on the Android emulator), and a local Supabase stack (`supabase/`: PostGIS, pgTAP,
`public.profiles` with RLS + signup trigger; types generated into `packages/shared`), and step 4 auth (email OTP via
supabase-js, session gate in the root layout, display-name onboarding, sign out, account deletion RPC), and step 5
the Map tab (Mapbox Outdoors via `@rnmapbox/maps` behind `features/map/QabzaMap.tsx`, foreground location with a
rationale screen, recenter button), and step 6 the activity recorder (`features/activity`: `RecorderEngine` over
expo-location + task-manager with an Android foreground service, every fix to expo-sqlite first, launch recovery,
GPS-lost banner, live stats + trail on the map), and step 7 trail upload (`public.activities` owner-only with a
GiST-indexed `MultiLineStringM` trail, `upload_activity` RPC validates + computes distance, idempotent per client id;
app SQLite upload queue with backoff, local trail deleted once uploaded), and step 8 corridor capture (10 m EPSG:6933 grid, `public.cells`,
`private.capture_corridor`: trail cleaning, geography buffer, cells), and step 9 loop capture (`private.trail_loops`:
areas enclosed where the route returns within 20 m of itself; `private.capture_activity` = corridor + loops, records
`activities.loop_area_m2`), and step 10 the capture worker (`private.capture_jobs` queue claimed with SKIP LOCKED by a pg_cron
worker (one since the disk-IO fix; a second can be re-added under load) in `ended_at` order, region advisory locks, retries; results in `public.capture_results`, which the
activity summary hears over Realtime), and step 11 the contest rules (most recent claim wins per cell, no decay; one
function per rule; `capture_results` reports new / taken / too-late area), and step 12 the territory layer (per-tile smoothed
shapes in `private.territories` rebuilt by each capture; `public.territories_in_view` RPC; Map tab draws mine (solid)
vs others (dashed) and shows owner + area on tap; `scripts/seed_territories.py` seeds a local fake city), and step 13 history + profile (Profile tab is a stack: stats
(area held, activities, distance), paged own-activity list, activity detail with the route over today's territory;
invoker RPCs `my_activities` / `my_activity` / `my_stats`; `scripts/seed_history.py` for worst-case data), and step 14 privacy +
retention (privacy zones 100–1000 m, max 5, stripped server-side at upload, at capture and retroactively; simplified
routes kept for history; raw trails deleted after 30 days by pg_cron; Account → Privacy and data screen with zones and
JSON export), and step 15 anti-cheat basics (per-fix mock-location flag dropped at upload; vehicle-speed and
impossible-acceleration fixes dropped by capture; the activity is flagged and the reason shown in the summary and
history), and step 16 the visual identity (dark-only "Night claim" look in `docs/DESIGN.md`: theme tokens in
`apps/mobile/src/theme/` with contrast tests, saffron = mine / sky = others, Space Grotesk numbers, our own "Qabza Night"
Mapbox style JSON, `components/ui` primitives on every screen, brand icon from `scripts/brand_icons.py`, and the claim
moment: stamp + Success haptic, reduced-motion aware), and redesign R1 ("Truck Art": indigo / magenta = mine / turquoise =
others / marigold, dark + light following the system via `useTheme()` + `makeStyles`, CVD-tested, `qabzaNightStyle` +
`qabzaDayStyle`, Big Shoulders headings, "Compass Q" icon), and R2 applied it on every screen (uppercase display
headings, `overline` labels, pill buttons, marigold chips, the claimed area as the summary's big number; the camera
survives a light/dark basemap swap; large-text fixes), and step 17 the field-test tooling (Android Alert dialogs themed by a config plugin, battery-saver guide screen, `scripts/field_report.py`, release-APK setup; the real-phone field test itself is step 26b, once the app is built), and step 18
welcome + Urdu (welcome hero with Join / Sign in, placeholder legal pages, a 6-card game tour shown once, a map area chip;
English / Urdu via `src/i18n` typed strings, Noto Nastaliq Urdu, RTL layout with an app reload on switch, Western digits),
and step 19 recording v2 (pre-start panel with route slot + options sheet + countdown, live claim estimate as the big number,
"Start moving" chip, hold-to-finish → save screen with an auto name + private note, summary links to the detail; motion
hints from `modules/qabza-motion` drop vehicle segments at upload with the `phone_vehicle` flag), and step 20 the Activities tab + inbox (Profile = Progress / Activities / Inbox
segments; server-side search by name / type / period with keyset paging, rename via `rename_activity`; `my_inbox` lists
activities that earned nothing with the reason, dismissable one by one or all, plus uploads still on the phone), and step 21 routes I (Routes from the map: draw with
tap-to-add points, snap to paths via Mapbox Directions behind `RoutingProvider`, undo / redo / clear, live distance,
server-projected capture (new / taken / mine) and "Loop closed"; `public.routes` owner-only with zones cut out; follow a
saved route under the live trail from `RouteSlot`), and step 22 auto-built loops (Routes → Build a loop: target
distance with less / more, start near me or at the map centre, "prefer new land" scoring 3 routed candidates by
projected new + taken area, new loop, save; shared routes deferred, and public with no option when built), and step 23 progress (server-derived XP: 10/km + 10/ha new + 15/ha taken,
uncapped, daily streak bonus to +50 %, levels ×1.2; flagged activities earn none; `public.my_progress` / `my_rivals`;
Progress segment: level + XP bar, totals, bests, challenges, rivals by name; private `avatars` bucket for the profile
picture), and step 24 social (friends by invite code with requests; leaderboards this week / all time for everyone,
friends or by place, places = rough city boxes in `private.regions`; pictures readable by every signed-in player;
clubs, private games and shared routes deferred), and step 25 seasons (non-cash only: monthly seasons with a season
board and no reset, automatic weekly city competitions, results recorded by cron, 12 badges, territory skins = fill
patterns unlocked by badges and seen by everyone, under the mine/others outlines), and step 26 watch sync (Health Connect on Android behind
`features/sync` `WorkoutSource`: Account → Watches and apps, only workouts that start after the source is turned on, from
trusted apps only (`private.trusted_import_apps`), uploaded through `upload_activity` with `source` and full territory;
overlaps skipped, skipped workouts in the inbox; HealthKit in step 29). Step 26b-1 (emulator checks) closed early; Urdu is paused (English only, `offeredLanguages`). Step 27 cloud plumbing:
cloud Supabase project `qabza` (Free, Mumbai) with every migration pushed, Google sign-in (native sheet) + Apple (iOS,
opt-in) above the email form, Sentry crash reports behind `lib/telemetry.ts` (coordinates scrubbed), EAS project with
development / preview / production profiles, update channels and env per profile, and step 28 notifications (in-app list
behind a bell on the map; opt-in pushes per type (taken, capture ready, badges + levels) asked in onboarding and Account;
taken batched ≤5/day, quiet hours; sent by pg_cron + pg_net to Expo, no location in payloads), and UI rework R3 (three tabs Me · Capture · Social: iOS NativeTabs, an Android
`FloatingTabBar` cleared with `useTabBarInset`; `TopBar` on main screens; recorder, save, routes and planning screens are
full-screen maps with a `MapPanel`; Me opens on a `LevelHero`; Social = Feed (friends' finished activities, or
"Everyone" = players who opted in, off by default; migration 20) / Boards / Friends; inbox cards with distance + time
(migration 21); new Join / Sign in layouts), and step 29 iOS parity (HealthKit as a second `WorkoutSource`, read-only,
Strava trusted on iOS, migrations 22–23; Watches and apps on iOS; Apple sign-in entitlement only when on; iOS tab-bar
insets; `ios-unsigned` workflow for xtool installs), and step 29b iOS extras (a recording Live Activity on the Lock
Screen / Dynamic Island: native SwiftUI widget extension in `targets/live-activity` via `@bacons/apple-targets`, driven by
`modules/qabza-live-activity`; opt-in saving of finished recordings to Apple Health with their routes; home widget
deferred, it needs App Groups), and step 40 (a pause or GPS gap resumed within 30 m joins the trail, so loops close
across it; never across anti-cheat drops; migration 25), and step 52 (Android recording notification: permission asked
once in the start flow, `modules/qabza-recording-notice` makes it quiet, lock-screen visible and tap → recorder; app 1.4.0), and step 41 (a loop earns only the area it encloses, no outer corridor strip; trail off any loop keeps its
corridor; `private.capture_area` shared by capture and route projection, which also gets the 50 m minimum; migration 27), and step 54 (corridor ~10 m: 5.5 m each side for every type, the
narrowest that never breaks on the 10 m grid; "on a loop" = within 10 m, tail ends linked to the loop; migration 28). Step 26b-3 (remaining on-screen checks, emulator) done; owner-only iPhone, Google sign-in and Sentry checks stay open. Next: step 42 (live number includes loops; build plan 2); 30–31 deferred. Git repo on GitHub (`main`). Build order with one prompt per step is in
`docs/build-plan-2.md` (its "Order" table says which step is next); `docs/build-plan.md` keeps the finished steps. The design is in
`docs/game-design.md` (decided mechanics, PostGIS approach, privacy defaults and the open questions). The `.claude/`
docs and skills were carried over from an earlier Expo + Supabase project (MacroFix) and adapted; anything there that
names a file that doesn't exist yet describes the intended setup, not the current one.

**Tech Stack** (planned, confirm when scaffolding): npm workspaces · TypeScript · Vitest · ESLint + Prettier ·
React Native + Expo (Expo Router; a dev build, since native maps and background location don't run in Expo Go) ·
`expo-location` + `expo-task-manager` + `expo-sqlite` for activity recording · Mapbox (`@rnmapbox/maps`) behind a
provider-neutral wrapper · Supabase (Postgres + **PostGIS**, Auth, RLS, pgmq/pg_cron queue; Free plan, Mumbai) where
capture is computed server-side · Sentry (crash reports, EU region) · EAS Build + Update · Hono API if Postgres functions aren't enough (hosting TBD) · EAS builds to the stores. Dev machine is Windows: Android emulator locally, iPhone via
the `ios-unsigned` GitHub Actions workflow + xtool (`/ios-sync`, `/ios-install`) once the repo exists.

**Full plan**: `docs/game-design.md`. Read it when a task touches gameplay, capture, ownership, privacy or
architecture.

---

## Always-Loaded Docs

@.claude/CODING_PRACTICES.md
@.claude/ARCHITECTURE_MAP.md
@.claude/QUICK_START.md
@.claude/skill-guide.md

---

## Rules

Analyze -> Design -> Develop -> Test

### 1. Keep the docs in sync with the code (mandatory)

Treat doc updates as part of the work. A task isn't finished until its docs are updated.
Do the updates in the same turn the work is completed, without waiting to be asked.

| When this changes... | ...update this |
|---|---|
| Folders or files are added, moved, or removed; a new key file appears | `.claude/ARCHITECTURE_MAP.md` (directory tree + key file locations) |
| A dev/test/build/lint/migration command is added or changes | `.claude/QUICK_START.md` |
| Project scope, stack, status, or description changes | The **Project Overview** section above |
| A new coding convention is agreed on or established | `.claude/CODING_PRACTICES.md` |
| A game-design or planning decision changes | `docs/game-design.md` (and tell the user) |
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

**Last Updated**: 2026-12-09
