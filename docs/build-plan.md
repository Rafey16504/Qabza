# QABZA build plan

One prompt per chat. Each step is one branch and one PR from the latest `main`. Paste the **Session rules** block
plus the step's prompt into a fresh chat (`/clear` between steps). Steps are ordered by dependency; don't skip ahead.

Decisions these prompts rely on are in `docs/game-design.md` §4 (Mapbox, `expo-location`, Supabase Free plan +
local stack, async capture worker, Google + Apple + email OTP). Open questions there are **asked**, never assumed.

---

## Session rules (paste at the top of every step)

```
Work on QABZA step <N> from docs/build-plan.md. Keep this chat to that one step.
Token rules:
- Read only what the step lists, plus CLAUDE.md (already loaded). Read docs/game-design.md only in the sections
  the step names. Don't read .claude/WORK_LOG.md (append only).
- Read the "Progress" section at the bottom of docs/build-plan.md first: it says what earlier steps left behind.
- Once code exists, use `graphify query "<question>"` before opening many files; use Grep/Glob with narrow
  patterns, and read files in ranges, not whole.
- Don't re-explain plans back to me; act, then summarise briefly.
Workflow: Analyze -> Design -> Develop -> Test. Branch `step-<N>-<slug>` from the latest main. Load the skills the
step lists before writing code. Tests must pass. Run /self-review and fix every 🔴/🟡. Update the docs per CLAUDE.md
rule 1, add a WORK_LOG line, and append a ≤5-line handoff for this step to "Progress". Commit on the step branch
(never on main), push, open a PR, and merge it yourself once CI is green and /self-review is clean.
If a step needs a decision that's an open question in game-design.md §7, stop and ask me with options.
Finish the chat with the ready-to-paste prompt for the next step: one code block holding this Session rules block
(with <N> filled in) followed by that step's prompt, including any amendments this step made to it.
```

---

## Phase 0: Foundations

### Step 1: Monorepo scaffold
```
Skills: expo:expo-overview, expo:expo-project-structure.
Read: .claude/ARCHITECTURE_MAP.md (planned structure), .claude/QUICK_START.md.
Build the npm-workspaces monorepo: root package.json (workspaces apps/*, packages/*), Node pinned to the current
LTS via Volta (`volta pin node@<lts>`) + `engines`, TypeScript strict base tsconfig, ESLint (flat config) + Prettier,
Vitest, .gitignore (.env*, node_modules, build output, supabase/.temp), .env.example (no values), and
packages/shared (TS + Zod, one sample schema + test). Root scripts: typecheck, lint, test, format.
Add .github/workflows/ci.yml running install, typecheck, lint and test on PRs.
Done when: `npm install && npm run typecheck && npm run lint && npm test` pass locally and CI is green.
Replace QUICK_START.md's "Expected setup" with the real commands that exist now.
```

### Step 2: Expo app shell (dev build on the emulator)
```
Skills: expo:expo-overview, expo:expo-project-structure, expo:expo-router, expo:expo-dev-client.
Read: .claude/CODING_PRACTICES.md is loaded; read the ARCHITECTURE_MAP planned structure only.
Create apps/mobile with the latest Expo SDK + Expo Router + TypeScript strict, `@/` alias → apps/mobile/src,
src/app with a (tabs) group: Map, Record, Profile (placeholder screens), src/features/, src/components/ui/,
src/lib/. Install expo-dev-client; app.config.ts reads env (EXPO_PUBLIC_* only, validated with Zod). Bundle id /
package: com.qabza.app (ask me if I want another). Root script dev:mobile.
Monorepo wiring (from step 1): keep the root `typescript ~6.0.x` (Expo SDK 58's template version; typescript-eslint
needs < 6.1), give apps/mobile its own `typecheck` script, a `vitest.config.ts` (defineProject, or exclude it from
root `test.projects` if it has no tests yet), and extend root ESLint with React / React Hooks rules for the app.
Metro must resolve `@qabza/shared` (workspace package exporting TS source). Components stay PascalCase.tsx
(CODING_PRACTICES), not the kebab-case the Expo structure skill suggests.
Build and run the dev build on the Android emulator (Medium_Phone_API_37) with `npx expo run:android`.
Done when: the app opens on the emulator with three tabs, typecheck/lint/test pass. Screenshot it.
```

### Step 3: Local Supabase + PostGIS baseline
```
Skills: supabase:supabase, supabase:supabase-postgres-best-practices.
First: make sure Docker Desktop is running and that no other project's Supabase stack is up
(`docker ps --filter "name=supabase_"`). If one is, show me which project and stop it with
`npx supabase stop --project-id <id>` (keeps its data).
Then: `npx supabase init` at the repo root (unique project_id "qabza"), add supabase CLI as a root devDependency,
scripts db:start / db:stop / db:reset / test:db / db:types (generate TS types into packages/shared).
Migration 1: create schemas `private`; enable postgis (in schema extensions) and pgtap; table public.profiles
(id = auth.users.id, display_name, created_at) with RLS on, policies to authenticated using (select auth.uid()),
explicit column grants, anon gets nothing; trigger in private schema creating a profile on signup.
pgTAP tests in supabase/tests/database/ for RLS (own row readable/updatable, others' not, anon nothing).
Also check and report: `select name, default_version from pg_available_extensions where name in
('h3','h3_postgis','pgmq','pg_cron')` (needed for steps 7–9).
Done when: db:reset + test:db pass, types generate, CI runs pgTAP (supabase start in CI) if feasible.
```

## Phase 1: Accounts and map

### Step 4: Auth (email OTP)
```
Skills: supabase:supabase, expo:expo-router, expo:expo-data-fetching.
Read: game-design.md §5 (privacy). 
Supabase client in apps/mobile/src/lib (expo-secure-store / AsyncStorage session storage per Supabase RN docs),
auth feature: email → 6-digit OTP sign-in (local Mailpit/Inbucket for codes), session gate in the root layout
(signed-out stack vs tabs), sign-out, and account deletion (server-side function that deletes the auth user and
cascades their data; as easy as sign-up). Onboarding: display name; terms checkbox not pre-checked.
Zod-validate inputs; accessible labels and error announcements. Unit tests for validation; pgTAP for the deletion
function. Google and Apple sign-in come in step 18; leave a clean slot for them.
From step 3: a profiles row already exists per user (signup trigger); onboarding only updates display_name
(null until set, 1–40 chars). Deleting the auth user cascades to profiles. Codes arrive in local Mailpit (:54324).
Keep new functions `security invoker` in `private`, exposed via a thin public RPC only where needed.
Done when: sign up → OTP → name → tabs → sign out → delete account works on the emulator.
```

### Step 5: Map screen (Mapbox)
```
Skills: expo:expo-overview (maps setup), expo:expo-native-ui.
Needs from me: Mapbox public token in apps/mobile/.env (EXPO_PUBLIC_MAPBOX_TOKEN); if the Android build asks for a downloads
token, tell me how to make a secret DOWNLOADS:READ token and put it only in apps/mobile/.env / gradle properties,
never git. Make EXPO_PUBLIC_MAPBOX_TOKEN required in apps/mobile/src/lib/publicEnv.ts (schema; env.ts only reads
the literal names) and update publicEnv.test.ts. The Map tab is now behind auth (step 4): sign in first.
Install @rnmapbox/maps via npx expo install + config plugin. Wrap it in src/features/map/QabzaMap.tsx so the app
never imports Mapbox directly (we may switch to MapLibre later; keep the wrapper API provider-neutral).
Map tab: full-screen map, user location puck, recenter button (≥44pt, accessibilityLabel), a Strava-like style
(Mapbox Outdoors/Standard to start; custom style later in step 15), attribution visible.
Location permission: foreground only here, with a plain-language rationale screen.
Done when: map renders on the emulator centred on a fake `adb emu geo fix` location; wrapper has no Mapbox
types leaking out.
```

## Phase 2: Recording (reliability first)

### Step 6: Activity recorder
```
Skills: expo:expo-overview, expo:expo-native-ui, ui-polish (only the "worst-case stress test" guide).
Read: game-design.md §2 "GPS quality", §5; CODING_PRACTICES "Geometry & Capture" + "Safe & Honest Play".
Feature src/features/activity: recorder behind an interface (RecorderEngine) so a paid engine can replace
expo-location later. Implementation: expo-location + expo-task-manager background updates with an Android
foreground service + persistent notification, iOS background location mode; request background permission only
when the user starts a first activity, with a rationale.
Every point goes straight to expo-sqlite (activity id, ts, lat, lng, accuracy, speed) before anything else.
Start / pause / resume / stop; activity type (walk / run / cycle). On app launch, detect an unfinished activity
and offer resume or finish. Detect gaps (no point for > N s) and show an honest "GPS lost" banner + haptic.
Live screen: big glanceable distance / time / pace, large controls usable while moving, live trail on the map
(add a provider-neutral `trail?: LatLng[]` prop to features/map/QabzaMap.tsx; never import @rnmapbox/maps elsewhere).
The expo-location plugin in app.config.ts sets background flags false (step 5): flip them on here, then run
`npx expo prebuild -p android --clean --no-install` before `npm run android`.
Tuning values in one config module with units in names. Unit tests for the gap detector and stats maths.
Test on the emulator by playing back a GPX route (Extended controls > Location); put 3 GPX fixtures in
fixtures/gpx/ (straight line, closed loop, figure-eight around a park in Lahore).
Done when: a 10-min GPX playback records fully with the app backgrounded and the screen off.
```

### Step 7: Trail upload + activities table
```
Skills: supabase:supabase, supabase:supabase-postgres-best-practices, expo:expo-data-fetching.
Read: game-design.md §4–5.
Zod schema for a trail upload in packages/shared (points = the shared TrailPoint (tsMs/lat/lng/accuracyM/speedMps)
plus `segment` (bumped on every resume, so the server never bridges a pause), activity type, client activity uuid
for idempotency (the local activity id from step 6, expo-crypto randomUUID), max point count). Migration: public.activities (owner, type, started_at,
ended_at, status enum pending/processing/done/rejected, client_id unique per owner, raw trail
geography(LineStringM or LineString + separate timestamps array), distance_m) with owner-only RLS (raw trail and
timestamps never readable by others), GiST index. Insert through an RPC (security definer only if justified, in a
narrow function) that validates and computes distance server-side.
App: upload queue in SQLite (features/activity/activityDb.ts: add migration 2 to its `migrations` array, never edit
migration 1); queue finished activities from ActivitySummary/finishRecording; retries with backoff when offline; the activity shows "uploading / waiting for
network / processed". Re-uploading the same client id is a no-op.
pgTAP: RLS (others can't read trails), idempotency, validation rejects. Integration test against the local stack.
Delete a local trail once the server confirms it (local retention; sign out already wipes them).
Done when: record → stop → upload works offline-then-online on the emulator.
```

## Phase 3: Capture engine (server)

### Step 8: Grid + trail (corridor) capture
```
Skills: supabase:supabase-postgres-best-practices.
Read: game-design.md §2, §3, §4, §7 q3–4; CODING_PRACTICES "Geometry & Capture".
Decide the grid with me first: show the step-3 extension check result and propose either H3 (res 12, ≈9 m edge)
if the h3 extension is available on hosted Supabase, or a metric square grid (20 m cells, keyed by integer x/y in a
local metric projection, not raw degrees or Web Mercator). Wait for my answer.
Input (from step 7): public.activities.trail is geography(MultiLineStringM) with one line per pause segment and
M = fix time in epoch ms; accuracies_m real[] follows the trail's point order (device speed isn't stored: derive it).
Then: private.capture_config (corridorHalfWidthM=10, accuracyCutoffM, maxSpeedMps per activity type,
maxJumpM, maxGapS = 15 to match the app's GPS-lost banner, …), point filtering (accuracy, speed, jumps) → cleaned
line split at pause segments and at gaps > maxGapS (a straight line across lost signal earns nothing; the app tells
the player so), ST_Buffer on geography → corridor
polygon → covered cells. Table public.cells (cell key, owner, captured_at, activity_id) and
private.activity_captures. Pure SQL functions, idempotent per activity, no ownership contest logic yet (unclaimed
or own cells only; others' cells are recorded as "challenged" for step 11).
pgTAP with coordinate fixtures: straight line (area ≈ length × 20 m), drift points dropped, teleport rejected,
two players on opposite sides of a building don't overlap. EXPLAIN ANALYZE the cell query as authenticated.
```

### Step 9: Loop (enclosed area) capture
```
Skills: supabase:supabase-postgres-best-practices.
Read: game-design.md §2 "Loop capture", §7 q4.
Detect closed loops anywhere in the cleaned route (point returns within loopCloseDistanceM of an earlier point,
min loop length and minLoopAreaM2 in config), build polygons with ST_MakePolygon / ST_MakeValid /
ST_Polygonize for self-intersections, union adjoining loops, add the covered cells to the capture. Parts of the
route outside loops keep corridor capture.
pgTAP fixtures: simple loop, figure-eight (two areas), loop with GPS drift at closure, tiny loop below minimum,
loop + tail. Record area in m² per activity.
From step 8: loops come from `private.clean_trail` pieces (a loop never spans a gap or pause), loop polygons become
cells via `private.area_cells(geometry 4326)` and go into the same `private.activity_captures` / `public.cells` path
as `private.capture_corridor` (extend it or wrap both in one `private.capture_activity`, still idempotent); new
tuning goes in `private.capture_config` columns. Test helpers to copy: pg_temp.track/shift/store in
`supabase/tests/database/corridor_capture.test.sql`.
```

### Step 10: Processing queue + worker
```
Skills: supabase:supabase, supabase:supabase-postgres-best-practices.
Use pgmq (or a jobs table with SKIP LOCKED if pgmq isn't available) + pg_cron to process pending activities:
status transitions, retries with a max attempt count, advisory lock per grid region so concurrent captures of
the same cells serialise, re-processing an activity gives the same result. Realtime (or a status row the app
subscribes to) tells the app "capture ready" with captured/new/challenged area.
App: activity summary sheet shows the result when it arrives. Integration test: upload 2 overlapping activities
concurrently, results are deterministic.
From step 8/9: the worker calls `private.capture_activity(activity_id)` (corridor + loops; it replaced
`capture_corridor`, returns captured/kept/challenged cell counts and sets `activities.loop_area_m2`); it doesn't
touch `activities.status` (the worker owns it). A 1-hour walk with a 1.6 km² loop takes ≈ 1.1 s;
very large loops (~100 km² ≈ 1M cells) need a statement timeout / cap decision. Outcomes depend on order
(an earlier activity processed after a later one sees "kept" instead of "captured"), so process in `ended_at` order.
```

### Step 11: Contest rules (decision first)
```
Read: game-design.md §3, §7 q1–2.
Don't code yet. Give me 3 contest-rule options (e.g. most recent wins; strength by repeat visits with decay;
defence window after capture) with how each plays in a dense city, how it can be gamed, and SQL cost. Same for
territory decay. After I choose, update game-design.md §3/§7, then implement as one function per rule, idempotent,
with pgTAP covering every row of the §3 table.
From step 10: rules run inside `private.capture_activity`, called only by the worker (`private.process_capture_job`),
which captures activities in `ended_at` order; `public.capture_results` reports covered/new/challenged m² (adjust its
columns if a rule changes what "challenged" means). An activity uploaded after a later, overlapping one was already
captured is still processed late: decide what that means under the chosen rule.
```

## Phase 4: Seeing territory

### Step 12: Territory layer on the map
```
Skills: supabase:supabase-postgres-best-practices, animation (only if adding capture reveal motion).
Read: game-design.md §3 (smooth territory, never show the grid).
Server: after each capture, rebuild per-owner territory polygons for the touched area (union cells → smooth with
buffer(+)/buffer(-) → ST_SimplifyPreserveTopology) into a territories table; RPC returning GeoJSON for a viewport
bbox at a zoom-appropriate simplification, with a row limit. Others see shapes only, no trails or timestamps.
App: territory layer in QabzaMap (fill + outline), my territory vs others distinguishable by pattern/outline and
not colour alone, refetch on pan (debounced) and on "capture ready". Tap a territory → owner name + area.
Check performance on the emulator with a seeded city (script to seed fake territories locally only).
From step 8: `public.cells` is owner-read-only (captured_at/activity_id are private); others must get shapes via the
RPC. `private.cell_geom(cx, cy)` gives a cell's 4326 square.
From step 11: captures now move cells between players (`contest_cells`), so a rebuild must cover every owner whose
cells the activity touched (previous owners lose area), not just the capturer. `private.activity_captures` lists the
activity's cells with outcome captured/kept/taken/too_late; only captured/taken change ownership. Rebuilds must stay
idempotent and order-independent like capture itself.
```

### Step 13: History, summary and profile
```
Skills: expo:expo-router, expo:expo-native-ui, ui-polish.
Activity list (own only), activity detail (map of my trail, distance, time, pace, area captured), profile stats
(total area held, activities, distance). Empty states, long names, huge numbers stress-tested.
From step 12: total area held = own rows in `public.cells` × 100 m² (owner-read), the same number the territory card
shows; `formatArea` now lives in `src/lib/formatArea.ts`. The activity map can reuse QabzaMap's `trail` + `territories`.
```

## Phase 5: Trust and safety

### Step 14: Privacy zones + retention
```
Read: game-design.md §5, §7 q8 (confirm the defaults with me first).
Privacy zones (user-marked radius, e.g. home) applied server-side before anything is stored as territory or
shown; trail simplification after capture; retention job for raw trails; settings screen to manage zones and
export / delete my data. pgTAP for zone filtering.
From step 13: history reads trails through `public.my_activity` (route GeoJSON) and `my_activities`/`my_stats`, and
moving time comes from the trail's M values (`private.moving_seconds`). Before simplifying or deleting trails, store
moving time (and anything else the history shows) on `activities`, and decide what the detail map shows once a trail
is gone (e.g. the simplified line, or "route no longer stored"); privacy zones must also hide the route there.
```

### Step 15: Anti-cheat basics
```
Android mock-location flag recorded per point and rejected server-side; vehicle-speed segments dropped; impossible
acceleration; activity flagged (not silently punished) with the reason shown to the user. pgTAP fixtures for a car
trip and a mocked trail.
From step 14: the `private.prepare_activity` insert trigger strips privacy-zone fixes through `private.strip_zones`,
which keeps `accuracies_m` in step with the kept fixes; any new per-fix array (e.g. mock flags) must be stripped the
same way (and in `apply_privacy_zone`). Raw trails are deleted 30 days after the activity once no capture job is
queued (`private.expire_raw_trails`), so store the flag and its reason on `activities`, never derive them later.
```

## Phase 6: Make it feel like a product

### Step 16: Visual identity + design system
```
Skills: ui-design, expo:expo-design-system, ui-polish, animation.
Visual direction for QABZA (own identity, not Strava's or INTVL's): colours, type, territory palette that works for
colour-blind players and over the map (contrast ≥ 3:1), dark map style. Write DESIGN.md + theme tokens, apply to
all screens, custom Mapbox style. Capture "claim" moment with motion + haptics, reduced-motion respected.
```

### Step 17: Field-test tooling (the field test itself is step 26b-2)
```
Build a release-like APK, install on my phone (I'll connect it via USB debugging). Battery-optimisation guide
screen for Xiaomi / Infinix / Tecno / Oppo / Vivo (link dontkillmyapp). I run 3 real activities; you analyse the
recorded points (gaps, accuracy) and the captures, then tune config and decide with me whether expo-location is
reliable enough or we switch the RecorderEngine to a paid engine.
From step 15: also check the anti-cheat thresholds against the real activities (`private.capture_config`
vehicle_speed_mps 6/7/13, vehicle_window_s 60, max_accel_mps2 2 over accel_window_s 10): no honest activity may be
flagged (`activities.flags`); tighten vehicle speed only if real car or rickshaw stretches slip under it.
From R2: while rebuilding, theme the native Android Alert dialog (Finish / Discard confirms still show the system's
teal buttons): a small config plugin setting `colorAccent`/the dialog theme to the scheme's accent, checked in both
schemes. Low memory on this PC: stop the Supabase stack and Gradle daemons (`gradlew --stop`) around native builds.
```

## Phase 6b: Redesign (Truck Art)

Owner picked palette #04 Truck Art + logo L15 Compass Q (2026-12-01). Two chats, **R1** (tokens, brand, map style) and
**R2** (apply across screens); their prompts and the decided values are in `docs/redesign-prompts.md`. Do them before
step 18 so new screens are built in the new look.

**R3** (UI rework, 2026-12-03, after step 28): Me · Capture · Social navigation, top bars, full-screen map layouts,
the Social feed and new auth screens; see the Progress entry and `docs/DESIGN.md` §6 "Layout (R3)".

## Phase 7: The full game loop (from the reference app's features)

The owner's reference app (screenshots in the gitignored `example/` folder; never copy its name, art or text) shows the
features below. Each step builds what the feature *does*, in Qabza's own design. "Decision first" steps stop and ask.

### Step 18: Welcome, feature tour and Urdu
```
Skills: expo:expo-router, ui-design, ui-polish, animation.
First launch: a hero screen ("Claim your city", Join / Sign in), then auth as today (Google/Apple buttons appear in
step 27; leave the slot). Terms + privacy links on the sign-up screen (pages can be placeholders, flagged).
First map open: a skippable 5–7 card tour (claim by trail, close loops, most recent claim wins, privacy zones, the
area chip), shown once (AsyncStorage `qabza.*`), reachable again from Account.
Language picker (English / اردو) on the welcome screen and in Account: add i18n (expo-localization + one strings
module per language, keys typed), move every user-facing string, Urdu in Noto Nastaliq Urdu with RTL layout handled
on each screen (checked by tests and code review now; on-screen RTL walk paused with Urdu, see the note after step 26b-1). Ask me whether Urdu shows
Western or Urdu digits.
```
Decided (owner, step 18): Western digits in Urdu; switching language reloads the app (`reloadAppAsync`) so the RTL
layout flips at once.

### Step 19: Recording flow v2
```
Skills: expo:expo-native-ui, animation, ui-polish.
Read: game-design.md §2, the activity feature folder (ranges).
Pre-start screen: activity type (Run / Walk / Ride), options sheet, chosen route slot (filled in step 21), Start.
During: claimed-area estimate as the big number (local corridor estimate, labelled as an estimate; the server
decides), "Start moving" chip while stationary, distance / time / pace row, Pause, Resume and hold-to-finish (no
accidental stops). Motion permission (Android Activity Recognition, iOS Motion & Fitness) with our own rationale
screen first: send a per-segment "on foot / cycling / in vehicle" hint with the upload and add an anti-cheat flag
when the phone says vehicle (new activity_flag value + sentence; drop, never punish, per CODING_PRACTICES).
End screen: auto name ("Evening run", in the chosen language), editable name + optional note (stored, owner-only),
Save or Resume. Link the summary to the activity detail (left undone in step 13).
Every new string goes in `src/i18n/strings/en.ts` + `ur.ts` (Urdu, Western digits); layouts use start/end
(`i18n/sourceChecks.test.ts` enforces both). The auto name comes from the strings, not hard-coded English.
```

### Step 20: Activities tab, search and the "needs attention" inbox
```
Skills: expo:expo-router, ui-polish, supabase:supabase-postgres-best-practices.
Profile becomes three segments: Progress (step 23 fills it), Activities, Inbox. Activities: search own activities by
name / date / type (server-side, keyset paging stays), rename. Inbox: uploads still queued or failed, and activities
that earned nothing with the reason ("too short", flags from activityFlags.ts, "inside privacy zones"), dismissable
one by one or all (dismissal stored server-side). pgTAP for any new RPC/column.
From step 19: `activities.name` / `note` exist (set only by `upload_activity`; clients have no update grant), so rename
is a new owner-only RPC that reuses the 1–80 trimmed check; `my_activities` already returns `name` (search it there);
`phone_vehicle` is a flag with a sentence in activityFlags.ts for the inbox.
```

### Step 21: Routes I: draw, save and follow (decision first)
```
Skills: supabase:supabase-postgres-best-practices, expo:expo-native-ui.
Ask me first: snap-to-roads source (Mapbox Map Matching / Directions API: free tier then paid, sends route points to
Mapbox; or self-hosted OSRM/Valhalla on OSM Pakistan later). Recommend one with costs.
Then: Routes screen from the map (My routes; toggles for my routes / territories), manual drawing with tap-to-add
points, snap to roads on/off, undo / redo / clear, live distance and a **projected capture** (server RPC running the
corridor + loop maths on the planned line against current ownership: new / taken / already mine, no writes), "Loop
closed" badge. `public.routes` (owner-only, RLS, cascade on account deletion, privacy zones stripped like trails).
Follow a saved route while recording: route under the live trail, no turn-by-turn.
From steps 19–20: the picked route goes in `RouteSlot` (PrestartPanel); use `components/ui/ChipGroup` /
`SegmentedControl` for the toggles; `public.routes` joins the `account_deletion` cascade pgTAP test; renames and other
player edits go through owner-only RPCs (no client update grant), like `rename_activity`.
```

### Step 22: Routes II: auto-build loops and shared routes (decision first)
```
Ask me first: what "shared" means (public to everyone / friends / clubs) and how a route's start is protected (a
shared route must never reveal where someone lives: trim it inside privacy zones, and ask whether to also trim the
first/last 200 m).
Auto-build: target distance with less / more, "start near me", "prefer new land" (scores candidate loops by
projected unclaimed + rivals' area), "new loop" to reroll, save. Uses the step 21 routing source.
From step 21: snapping is `RoutingProvider` (`features/routes/routing.ts`; Mapbox Directions in `mapboxDirections.ts`,
the only caller; a multi-waypoint loop request belongs there too). Score candidates with `public.project_route_capture`
(new / taken / mine, ~0.75 s for a 20 km loop: score a few candidates, not dozens). Save through `public.save_route`
(zones cut by `prepare_route`); limits in `private.route_config` (5,000 points, 50 km, 200 routes). Sharing needs a new
column + a non-owner read path (today `routes` is owner-only RLS and `my_routes` filters by owner); a shared route must
also be trimmed by the owner's zones at read time (`private.clip_route`). Draw screen = `DrawRouteScreen` +
`useRouteDrawing` (`routeDraft.ts` history); the followed route = `followedRoute.ts`.
```

### Step 23: Progress: levels, challenges, rivals, personal bests (decision first)
```
Ask me first: the XP formula (area claimed, area taken back, distance, streaks?) and level curve, with a recommended
default; XP must never reward risky behaviour or vehicle trips (flagged activities earn none).
Server computes XP/levels (never the client). Progress segment: level + XP bar, area held and best, rivals (players
you took cells from / who took yours most, from private.activity_captures; names only, no locations or times),
challenges (one-off onboarding tasks: first loop, set a privacy zone, add a profile picture, plan a route), personal
bests (largest single claim, longest loop, most area held). Profile picture via Supabase Storage (owner-write bucket,
size + type limits, removed on account deletion).
```

### Step 24: Social: friends, clubs, private games, leaderboards (decision first)
Done (owner's scope): friends by invite code + leaderboards (week / all time × everyone / friends / place) + pictures
readable by all. Deferred: clubs, private games, shared routes. v2: real place outlines (game-design §7 q7).
```
Read: game-design.md §7 q7. Propose the scope with me before building.
Map header modes: Solo (today's map), Private (a private game among invited friends with its own ownership layer)
and Club (members' territory shown as one team colour). Friends by invite code/link, clubs with join/leave,
leaderboards (city / neighbourhood by area held, weekly). Every new owner group gets a pattern plus a colour
(DESIGN.md rule). Private games need their own cells table or a game_id on cells: design and EXPLAIN it first.
From step 22 (deferred here): shared routes. Owner's call: a shared route is public, no per-route visibility option.
Still ask: hide the start/end beyond privacy zones (trim first/last 200 m?). Needs a column + a non-owner read path
(`routes` is owner-only RLS, `my_routes` filters by owner) and the owner's zones applied at read time (`private.clip_route`).
From step 23: profile pictures live in the private `avatars` bucket (`<uid>/avatar.jpg`, owner-only Storage RLS);
decide whether friends / club members see them (a read policy or signed URLs from a definer RPC). Rivals
(`public.my_rivals`) are names + area only; leaderboards should reuse `private.area_held_bests` / cell counts, and
weekly ones can sum `private.activity_xp` or capture_results per week (flagged activities earn nothing).
```

### Step 25: Seasons, collectables and competitions (decision first)
```
Ask me first, and flag the legal side: cash-prize competitions with "entries" can count as a lottery or gambling in
Pakistan and under store rules; recommend non-cash rewards (badges, territory skins, sponsor vouchers) unless I get
legal advice. Then build: seasons with start/end, collectable badges for milestones, cosmetic territory skins
(pattern/fill only, never hiding the mine/others outline difference), a competitions list with time left.
```

### Step 26: Device sync: import from watches (decision first)
```
Ask me first: Health Connect (Android) + HealthKit (iOS) cover most watches (Garmin, Samsung, Fitbit, Polar via their
apps) without partner deals; direct Garmin / Strava / COROS APIs need approval. Recommend the first slice.
Imported activities go through the same upload_activity path and anti-cheat; they have no per-fix mocked flag, so
decide with me whether they earn full territory. Sync screen: connected sources, last sync; imports that can't be
added (with reasons) land in the step 20 inbox. Never import without the user turning a source on.
```

### Step 26b-1: On-screen checks on the Android emulator (once steps 18–26 are built)

Closed early by the owner (2026-12-02): what was checked is in its Progress handoff; the rest is step 26b-3 at the end.

```
Everything from steps 17–26 that the emulator can show; the real-world field test is 26b-2. Setup: stop the Supabase
stack and Gradle daemons around native builds (low memory), `cd apps/mobile && npx expo prebuild -p android --clean
--no-install` (expo-localization, qabza-motion, expo-image-picker / -manipulator, react-native-health-connect, minSdk 26),
`npm run android` on an Android 14+ AVD (Health Connect built in), `npm run db:start`, re-seed with
`scripts/seed_territories.py --me <email>` + `scripts/seed_history.py --email <email>` (step 26 ran `db:reset`). Drive the
screens with `scripts/emu_ui.py`; play trails with `scripts/gpx_playback.py`. Every check below in English (Urdu is paused,
see the note after this step), dark + light, 2× text unless it says otherwise; fix what breaks (UI, strings, layout), and log anything only a phone can show for 26b-2.
Step 17: battery guide screen (Account → "Keep recording with the screen off"), themed Finish / Discard Alert dialogs.
Step 18: welcome hero + claim-grid animation (and reduced motion), Join / Sign in headings, terms + privacy links and modal
pages, the tour on first map visit (once only; Skip, Back, Next) and from Account, the area chip (tap → Profile; clear of
the compass), no language picker while only English is offered.
Step 19 (trail from a GPX): pre-start panel (type pills, route slot, options sheet, countdown + reduced motion), motion
rationale → Activity Recognition prompt (deny = records without hints), live claim estimate labelled as an estimate,
"Start moving" chip while still, hold-to-finish fill (RTL start edge, early release drains, TalkBack activate), save screen
(auto name, note, Save / Resume, kill-and-relaunch on it), summary → activity detail link (cross-tab push),
screen-awake option. (A real car stretch flagged phone_vehicle is 26b-2.)
Step 20: Profile segments (Progress / Activities / Inbox, marigold selected pill, inbox badge count + TalkBack label, labels
not clipped in Nastaliq), Activities search (debounced, keyboard dismiss on drag, focus kept while results reload), type +
When chips wrapping at 2× text, "No activities match" + Clear filters, paging with a filter on the 1,284-row seed, Rename on
the detail (inline field, error for blank, header title updates), Inbox sections (On this phone: Upload now / Remove from
phone; Not added from your watch: reason, Dismiss / Dismiss all; Earned nothing: reason sentences, Dismiss per row, Dismiss
all), the inbox refreshing when an upload finishes.
Step 21: Map → Routes button (under/over recenter, clear of the territory card), My routes (map framed on all routes, Show
chips routes / territory / both, empty state, select → bolder line + Follow / Rename / Delete, delete confirm), Draw route
(tap adds dots + dashed marigold line, snap On with a real Mapbox Directions leg on walking + cycling, snap failure offline
(airplane mode) → straight leg + notice, undo / redo / clear, distance, projected capture tiles over the seeded city with
new / taken / mine, "Loop closed" badge on a square, Save → name sheet, zone error), Follow → Record tab RouteSlot (name,
distance, Change, Stop following) and the route under the live trail, kill-and-relaunch mid-activity keeps it, sign out
clears it. Step 22: build / new loop / save near me + map centre, failure messages, camera framing.
Step 23: Profile header picture (initial when none, tap → photo picker with square crop, upload spinner, change / remove
menu, error line), Progress: level + XP bar (TalkBack reads the percentage), "x / y XP" and "to level N" wrapping, streak
line vs rest-day text, totals, personal bests, Getting started rows (tick + Done; Record / Add a zone / Choose a photo /
Plan a route navigate), rivals with long names, the XP explainer; account deletion with a picture removes it.
Step 24: Progress → Leaderboards / Friends (request count), This week / All time pills, Everyone / Friends / By place chips,
rows (rank, picture or initial, long names, your row outlined + "You", own row after the ⋯ gap), empty texts, places list
(Countries then Cities, Urdu names, players count) → place board; Friends: code as ABCD-EFGH, Share invite sheet, the
`qabza://profile/friends?code=…` link (`adb shell am start -d`) filling the code (cold start + running), add by code (each
result sentence), accept / decline / cancel / remove (confirm), other players' pictures loading.
Step 25: season card (month name, time left, "You're #N" vs not ranked, three buttons), Season pill on Leaderboards
and place boards, Competitions (season first, your cities outlined, time left, leader line, tap → board), Badges and skins
(swatch pattern on the magenta swatch, locked rows disabled with "Unlocks with", In use; badge tiles wrapping at 2× text,
progress bars), a chosen skin on your land and another player's on both basemaps (pattern under the outlines, solid vs
dashed still clear). Time `public.competitions()` on the 715k-cell seed.
Step 26: Account → Watches and apps: unavailable / off / Turn on (Health Connect's permission screen) / denied / on + last
sync / Sync now with a route prompt per workout / Turn off / Open Health Connect. Write test exercise sessions (with a
route) into Health Connect (Health Connect Toolbox APK, or a temporary debug-only writer): one imported once with its
territory captured (no accuracy → capture_config.import_unknown_accuracy_m = 10 m), one overlapping a phone recording
skipped into the inbox, dismiss; an untrusted app's session refused. Health Connect's privacy-policy link (rationale
intent) opens the app root: decide with me whether to route it to /legal/privacy before release (Play Console Health
Connect declaration is step 31).
```

**Urdu paused (owner, 2026-12-02, during 26b-1):** only English is offered (`offeredLanguages` in `i18n/language.ts`);
Urdu strings, RTL code and their tests stay. Seen on the emulator before pausing: at 2× text Nastaliq labels break (chip
and segment text clipped to stray marks, "سرگرمیاں" truncated); fine at 1×. Bringing Urdu back = add `'ur'` to
`offeredLanguages`, fix Nastaliq at large text (Android 14+ scales font size and line height non-linearly), then walk
the old step-18 Urdu checks (mirrored layout, no reload loop, every screen + Alert dialogs + the recording notification in
Urdu, numbers + units, tour slide direction, chip vs compass in RTL).

## Phase 8: Launch prep

### Step 27: Cloud + production plumbing
```
Skills: supabase:supabase, expo:eas-app-stores, expo:eas-update, expo:expo-dev-client.
Needs from me: Supabase cloud project (Free plan, Mumbai region), Expo account, Google Cloud OAuth client,
(Apple dev account when ready). Link + push migrations, Google + Apple sign-in (buttons in the step 18 slot: the
comment above the email form in `app/(auth)/sign-in.tsx`; labels in both strings modules), Sentry
(review what data it sends and scrub coordinates), EAS build profiles (development / preview / production), EAS
Update channels, env per profile. Note: the Free plan pauses after a week of inactivity; plan the upgrade before
public launch.
```

### Step 28: Notifications
```
Skills: expo:expo-native-ui.
Push (expo-notifications, FCM/APNs from step 27): "your territory was taken" (batched, at most a few a day, quiet
hours), capture ready, challenge done. Bell + in-app list on the map header. Per-type opt-outs in Account; ask before
turning any on (consent is explicit). No location in payloads.
From step 27: no Firebase project exists yet. Android push needs one (google-services.json via an EAS file env var,
never committed) and its FCM V1 service-account key uploaded with `eas credentials`; push tokens are per EAS build, so
test on a preview build (Expo Go / dev client tokens differ). Sending runs server-side (Supabase: pg_cron/Edge
Function or a database webhook); the Expo push access token is a secret (Supabase secret, never in the app).
```

### Step 29: iOS parity
```
Run /ios-sync: background location modes, motion permission string, permission strings, Apple sign-in, map
attribution, App Store rules. Then /ios-install for the iPhone build.
From step 26: add HealthKit as a second `WorkoutSource` (features/sync; HKWorkout + HKWorkoutRoute, read-only
entitlement + usage string), source `healthkit` in `public.activity_source` + its trusted apps (Apple Watch / Health,
Garmin Connect, Strava? decide with me), same rules: only after the player turns it on, only new workouts, overlaps
skipped, skipped ones in the inbox. Show the Watches and apps button on iOS too.
From step 27: Sign in with Apple is wired (`appleAuth.ts`, nonce) but off: it needs the paid Apple developer account,
`EXPO_PUBLIC_APPLE_SIGN_IN=on` (adds the entitlement; a free Apple ID / xtool build can't sign it, so keep it off there),
the bundle id in Supabase → Apple → Client IDs, and App Store rule 5.1.1(v): deleting an account must revoke the Apple
token (Supabase admin or Apple's revoke endpoint, server-side). Google on iOS needs an iOS OAuth client
(`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, which also sets the URL scheme) appended to Supabase's Google Client IDs.
From step 28: iOS push needs an APNs key (paid Apple developer account) via `eas credentials -p ios`; a free Apple ID /
xtool build gets no push token, so Account → Notifications shows "can't receive" there (expected). Check the iOS
permission prompt appears only after a type is turned on, and a tapped push opens the right screen.
From R3: iOS uses the system tab bar (`NativeTabs`, Me · Capture · Social, Liquid Glass on iOS 26), never Android's
`FloatingTabBar`; check `useTabBarInset` returns 0 there (the system counts the bar in the safe area) and that tab content,
`TopBar`s and the map-screen `MapPanel`s clear the bar, the Dynamic Island and the home indicator. SF Symbol names in
`features/navigation/tabItems.ts` and `BackButton` (`chevron.backward` mirrors itself in RTL). Before testing against the
cloud, `npx supabase db push --remote --dry-run` (migrations 20 feed, 21 inbox stats), then push.
```

### Step 29b: iOS-only extras (done 2026-12-03: Live Activity + Apple Health write; home-screen widget deferred, App Groups)
```
Ask me first which to build (each is unverified on a free Apple ID / xtool build; check before promising): a Live
Activity on the Lock Screen / Dynamic Island while recording (distance, moving time, the claim estimate, labelled as one;
a native ActivityKit widget target via a config plugin, updated from the recorder, ended when the activity ends);
writing finished Qabza recordings to Apple Health as workouts with their route (a write purpose string, opt-in in
Account → Watches and apps, never writing a workout that came in from Health, no loop); a home-screen widget (area held,
level, needs App Groups = paid account). Same rules as everywhere: no location in anything shared, reduced motion,
glanceable only while moving. After building, rerun the ios-unsigned workflow and note what a free Apple ID could sign.
```

## Phase 9: Device testing (last, owner 2026-12-02)

Run once the cloud plumbing (27) exists, after 28–29.

### Step 26b-3: Remaining on-screen checks (moved to the end, owner 2026-12-02)
```
The 26b-1 checks left open when the owner closed it early (its prompt above lists each one in full): Step 17 battery
guide + Finish / Discard dialogs; Step 19 recording with a GPX (pre-start, motion rationale, estimate, Start moving,
hold-to-finish, save screen, summary → detail, screen awake); Step 20 Activities search / paging / Rename and the Inbox
sections; Step 21–22 routes, snapping, follow, auto loops; Step 23 profile picture + Progress rows; Step 26 Health Connect
imports (trusted with a route, overlap skipped into the inbox, untrusted refused); a light-mode pass at 1× text. Run on
the emulator or the phone, whichever 26b-2 has set up. Also from 26b-1: loading indicators on Competitions and Badges,
Health Connect's privacy-policy link → /legal/privacy (decide with me), and remove SYSTEM_ALERT_WINDOW before release.
From step 27 (sign-in screen): Google button + "Or use your email" divider in dark/light at 1× and 2× text, the
account picker, cancel (no error), a Google account outside the consent screen's test users (error sentence), sign-in
→ onboarding → tabs, sign out then Google again (picker shows); email code arrives from the Gmail sender as 6 digits.
Sentry: one forced crash in a preview build reaches the EU project with a readable stack and no coordinates.
From step 28 (no FCM needed; real push delivery moved to step 31, owner 2026-12-03): onboarding's three unticked boxes →
system prompt only after a tick; Account → Notifications switches (blocked → Open settings, no-FCM build → "can't
receive"); the bell + unread count beside the area chip (1× / 2× text, dark / light, clear of the compass); the list (unread
dot, Show older, empty state), rows created by real captures between two local accounts.
From step 29 (iPhone, `ios-unsigned` build + `/ios-install`; set the repo variables first): the native tab bar (Me ·
Capture · Social, Liquid Glass on iOS 26, minimises on scroll) with tab content, TopBars and the Capture dock clear of the
bar, the Dynamic Island and the home indicator (`NativeTabInsetProbe` measures the bar for the map dock; scroll views get
automatic insets, `useTabBarInset` = 0 on iOS), swipe-back on stack screens, `BackButton` chevron in RTL; location prompts
(when in use, then "Always" after the rationale) and recording with the phone locked (blue indicator), the motion prompt;
Apple Health: turn on → the Health sheet (Workouts + Workout Routes), an Apple Watch / Strava workout with a route
imported, one overlapping a recording skipped into the inbox, an untrusted app's refused, and the real bundle ids in
`healthkit` rows of `private.trusted_import_apps` (fix any that differ); whether xtool signs the HealthKit entitlement
(workflow input `healthkit: false` if not); Account → Notifications shows "can't receive" on the free-ID build; Dynamic
Type at the largest size; dark / light. Paid-account checks (APNs push, Sign in with Apple) wait for step 31.
From step 29b: first set the repo variables and run `ios-unsigned` (its 29b run stopped at config for lack of them, so
the Live Activity Swift and the HealthKit write have never compiled: fix any build errors first). Then on the iPhone: whether xtool signs the Live Activity extension (`Qabza.app/PlugIns/QabzaLiveActivity.appex`, no
entitlements; workflow input `live_activity: false` if not); the Live Activity on the Lock Screen and Dynamic Island while
recording (estimate labelled, distance updates every ~10 s, moving time counts by itself, Paused while paused, gone after
Save, after sign out and after a relaunch with nothing unfinished; tapping opens the app; VoiceOver reads "Claim estimate
… The server decides"; Reduce Motion stops the number roll); Account → Watches and apps → "Save my recordings to Apple
Health": the Health sheet asks to write Workouts + Workout Routes, a saved recording appears in Health → Workouts with
its route map and distance, refusing shows the sentence + Open Apple Health, and the saved workout never comes back as
an import (no inbox row).
```

### Step 26b-2: Field test on a real Android phone (moved to the end, owner 2026-12-02)
```
Needs the phone, a real watch and real trips; on-screen UI was checked in 26b-1 (read its Progress handoff for anything it
left for the phone). Build the preview APK against the cloud project from step 27 (`eas build -p android --profile preview`, no `adb
reverse` needed; first add a Google Android OAuth client for the EAS key's SHA-1 from `eas credentials -p android`
and append its id to Supabase's Google Client IDs) and install it;
check the battery guide against the phone's maker settings and recording with the screen off. I run 3 real activities
(walk, run or cycle, and one with a car or rickshaw stretch); you analyse them with `scripts/field_report.py` (gaps,
accuracy, speeds, flags, captures), tune config, and decide with me whether expo-location is reliable enough or we switch
the RecorderEngine to a paid engine. Anti-cheat: check `private.capture_config` (vehicle_speed_mps 6/7/13,
vehicle_window_s 60, max_accel_mps2 2 over accel_window_s 10) against the real activities: no honest activity may be
flagged (`activities.flags`); tighten vehicle speed only if real car or rickshaw stretches slip under it; the car stretch
is flagged phone_vehicle and dropped (real Activity Recognition). Watch sync: a real watch workout (Garmin, Samsung,
Fitbit…) imported once with its territory; check the package names in `private.trusted_import_apps` against each app's
real `dataOrigin` (COROS especially) and fix them in a new migration. Skin tile density on a 3× screen.
```

### Step 26b-4: Improvements found on the real phone (list grows during 26b-2, owner 2026-12-04)
```
Improvements the owner asked for while using the preview build on a real phone (Samsung S22). Build each one,
keeping the project rules (theme tokens, strings in en.ts, RTL-safe, reduced motion, a11y labels, tests):
1. Game tour (features/tour/TourScreen): swipe between cards both ways (left/right, RTL-aware), and make the
   progress dots tappable to jump to that card (each dot a labelled button, 44pt target, "Card 3 of 6").
2. Device location switched off: granting the permission doesn't turn the phone's Location on, and nothing checks it
   (no `hasServicesEnabledAsync` anywhere). Check it on the map (after the rationale) and before Start; on Android
   offer the system "Turn on location" dialog (`Location.enableNetworkProviderAsync`), on iOS a short explanation +
   open Settings. Show a clear state ("Location is off": map, pre-start panel), re-check on app foreground, and
   never start a recording with it off. Goes through `locationAccess.ts` / `useLocationAccess` (+ tests).
3. Push notifications fail on the preview build: every toggle in Notification settings shows red "This version of the
   app can't receive notifications yet" (log: `Push registration failed`, `E_REGISTRATION_FAILED` from the Expo push
   token = no FCM config in the build). Fix the cause: the owner's Firebase setup in QUICK_START "Push notifications"
   (google-services.json as EAS file env `GOOGLE_SERVICES_JSON`, FCM V1 key, Expo token in Vault), rebuild, confirm a
   token lands in `push_tokens`. Fix the UX too: (a) turning a type OFF re-registers and shows the same error, it
   shouldn't try; (b) onboarding failed the same way silently (all types on, no notice), so tell the player there too;
   (c) don't re-attempt and re-error on every toggle once it failed this session.
4. Android system navigation bar (3-button) is light grey over the dark app after the first launch / onboarding, with
   map labels showing through it; after an app restart it is dark. Make it follow the theme (dark scheme → dark bar,
   light → light) from the first screen on, and keep the map's content out from under it.
5. The map compass shows all the time, even pointing north (`compassEnabled` in QabzaMap without fading). Show it only
   when the map is rotated (`compassFadeWhenNorth`), so it doesn't clutter the top end corner.
6. Keyboard hides text fields on Android (edge-to-edge, Android 16): Draw route → Save route (name field + Save /
   Cancel) and My routes → Rename are fully under the keyboard. `PlanningLayout`, `FormScreen`, `SaveActivityScreen`
   (and `SignInScreen`, `AddZoneScreen`) use `KeyboardAvoidingView behavior={ios ? 'padding' : undefined}`, which
   relies on adjustResize, gone under edge-to-edge. Fix once for every screen (e.g. react-native-keyboard-controller's
   `KeyboardAvoidingView`/`KeyboardAwareScrollView`, or `behavior="padding"` on Android too) and check each text field:
   route name, route rename, save activity name + note, activity rename, sign-in email + code, onboarding name, add
   friend code, feed search, activity search.
7. My routes card: Rename and Delete stack in a column at different widths under Follow (looks broken); put them side
   by side (or Rename / Delete as a row of equal buttons). The card shows the distance twice when the name is the
   auto name ("Route 2.35 km" then "2.35 km"). When a route is selected the map strip doesn't fit the route to view.
8. "Loop closed" shows for a drawn route whose capture adds no loop area (2.35 km route → 4.72 ha ≈ the 20 m corridor
   only): a tiny self-overlap at a snapped leg's start counts as a loop. Only say "Loop closed" when the loop adds area
   (≥ the minimum loop area), in `project_route_capture` / save_route's `loop_closed`.
9. Toggle rows (`ToggleRow`, "Snap to paths", Routes' "My routes" / "Territory"): tapping the label does nothing, only
   the small switch toggles. Make the whole row the touch target (one accessible switch).
10. **Standing still claims land (game-breaking)**: a 1:41 recording without moving (distance 0 m) was captured as
    +400 m² (100 new, 300 taken from two other accounts). GPS jitter of a few metres becomes a 20 m corridor. Server:
    drop stationary jitter in `clean_trail` (e.g. fixes within the accuracy radius of the last kept fix don't extend
    the trail) and give no territory below a minimum moved distance (a `capture_config` value, e.g. 50 m, with a
    flag/inbox reason "too short"). Phone: the claim estimate showed ≈ 300 m² at 0 m; show 0 until the player has
    moved that minimum. Add pgTAP + fixture (stationary jitter).
11. Activity summary sheet: after the capture result arrives the panel grows so tall the map is a ~60 px strip (Mapbox
    logo under the top bar, compass hidden behind the panel). Cap the panel (scroll inside it) so the route map stays
    visible. Before the result, the summary map zoomed out to city level with the route off-centre: fit the camera to
    the recorded trail (or a sensible zoom around the position when the trail is a point).
12. Save activity screen has no way to discard a recording (only Save or Resume): add "Discard" with a confirm, so a
    test or accidental recording never uploads. Recording options sheet: the "Turn on" button (Motion check) sits
    half under the Android navigation bar; pad the sheet by the bottom inset. "Hold to finish" wraps onto two lines
    on a 1080 px phone; shorten or size the button so it stays on one.
13. Activity detail: (a) stat tiles break their labels mid-word ("DISTANC / E", "AVG PACE" cut to "AVG", "--:--" and
    "/km" on separate lines) on a 1080 px S22 at default font size: the overline letter-spacing + three tiles don't
    fit; let labels shrink/wrap on word boundaries or stack tiles (`useScaledBasis`). (b) The scroll content runs
    under the Android navigation bar ("Taken from other players" behind the buttons): pad by the bottom inset.
    (c) The map shows no territory for the 400 m² this activity captured (only the start dot): check that
    `territories_in_view` / smoothing doesn't drop small shapes, or say why it's not shown. (d) Distance is 0 m on
    the summary but 10 m on the detail (phone vs server): use one source, or explain the difference.
14. Me tab: the Progress / Activities / Inbox segmented control doesn't fit next to the Account gear on a 1080 px
    phone, so "Inbox" wraps onto a second full-width row. Keep the three segments on one row (icons smaller, gear
    outside the control, or segments that shrink) at default and large font sizes.
15. Account: "Delete account" sits half under the Android navigation bar and can't scroll clear of it (scroll content
    lacks the bottom inset). Same check for every scroll screen's last item (Notifications settings, Privacy, Badges).
16. Battery guide: no Samsung section, so a Galaxy (the most common phone here) lands on "Other phones". Add Samsung
    (One UI): Settings › Apps › Qabza › Battery › Unrestricted (checked on an S22, One UI / Android 16) and Settings ›
    Battery › Background usage limits: keep Qabza out of "Sleeping apps" / "Deep sleeping apps" (add to "Never
    sleeping apps"); put the detected maker's card first.
17. Auto-build loop: the "Less" / "More" buttons break mid-word ("Le / ss", "Mo / re"): give them icons (− / +) with
    the words as labels, or room for the word. The floating "New loop" button sits over the middle of the map, on top
    of the loop, and the camera doesn't fit the whole loop (its bottom is hidden under the button / panel): fit the
    route with the panel + button as padding, and move "New loop" into the panel or a corner. The top bar's
    accessibility label still says "Add two points to see what this route would capture" on this screen. The loop
    starts at home inside a privacy zone and the projection counts it as 28 ha new: check `project_route_capture`
    subtracts the player's zones like capture does (or say the zone part won't count).
18. Add privacy zone: the screen opens zoomed out and off-centre with "Add zone here" greyed out and no reason shown
    (it waits for a location fix). Centre on the player at street zoom straight away, show the radius circle at once,
    and say "Finding your location…" while the button waits.
19. A JS crash (the preview "Send a test crash report") leaves a blank grey screen with the process still alive
    (`ReactHost.handleHostException`, React instance gone): the player is stuck until they swipe the app away. Show a
    "Something went wrong, restart" screen (Sentry ErrorBoundary fallback → `reloadAppAsync`) or let the process end.
    Also set `replaysSessionSampleRate: 0` / `replaysOnErrorSampleRate: 0` explicitly in `telemetry.ts`: the
    native ReplayIntegration loads and only the SDK default keeps it off (privacy rule: no screen recordings).
20. Disk IO was being used a lot in supabase. Make sure something like that never happens again, not just with the disk io but with other things as well.
```

## Phase 10: Owner ideas (2026-12-06; release + pricing stay on hold)

### Step 32: Reference study of INTVL on the S22 (research only, no code)
```
Install INTVL from the Play Store on the dev phone (S22, full access: [[dev-phone-full-access]]) and walk through it
with scrcpy / emu_ui.py screenshots: onboarding, map, territory look at every zoom, recording, route drawing, colours /
customisation, social, progress. Write what's worth borrowing (patterns, not their art, names or look) as a short
note in docs/ (what, why it fits Qabza, which later step uses it) and amend steps 33–36 with it. Screenshots stay out
of git. Don't build a copy of INTVL: take ideas, keep Qabza's own identity (docs/DESIGN.md).
```

### Step 33: Player territory colours (decision first)
```
Territory colour stops being part of the app theme: each player owns a colour, shown in dark and light themes alike.
Owner's rules (2026-12-06): new players pick from a starter set; any other colour can be claimed, but if another
player holds it you take it by out-capturing them that week (land gained this week > theirs); premium colours unlock
at a total-area milestone, the first player to reach it gets the colour, and later challengers must beat that
holder's weekly record. Decide with me first: colour granularity (a curated palette of N distinct hues, not millions:
neighbours on the map must stay tellable apart, incl. colour-blind, so mine vs others keeps an outline difference),
what "beat" means exactly (week board = `gained_cells`), what the loser gets (auto-picked free colour + notification),
tie rules, and how this fits skins. Server-owned: `player_colours` written only by definer RPCs, recomputed by the
weekly `finalize_contests`; `territories_in_view` returns each owner's colour; contrast check of every palette colour
over both basemaps in colors.test.ts. Update docs/game-design.md + DESIGN.md (tell me what changed).
```

### Step 34: Territory at every zoom + globe
```
Every player's territory stays visible at every zoom, and zooming all the way out shows the globe (Mapbox
`projection: 'globe'` in both qabza styles). Today `territories_in_view` is bounded (viewport size, owner count), so
far zoom shows nothing. Add zoom-level summaries: per zoom band, precomputed coarse shapes (e.g. per 10 km / 100 km
tile, simplified, rebuilt by the territory rebuild or a cron) or Mapbox vector tiles served from Postgres
(`ST_AsMVT`) so the payload stays small at any zoom. Check plans with EXPLAIN as authenticated and the payload size at
world zoom with the 200-player seed. Privacy unchanged: shapes only.
```

### Step 35: Free-hand route drawing + walking-aware snapping
```
Drawing a route for walk / run currently snaps like a car: a point on the far side of a road makes a long detour to
a U-turn. (a) Snap walk/run with the Mapbox Directions `walking` profile (check `mapboxDirections.ts` uses the
activity type, not `driving`/`cycling`, for walk/run) and allow crossing roads. (b) Add a "Draw" mode: drag a finger
to draw a line or loop free-hand (simplified on the phone, then projected with `project_route_capture` like any
route), switchable with Tap / Snap in DrawToolbar; map panning stays possible (two-finger pan or a mode toggle). Tests
for the freehand simplification and the profile choice.
```

### Step 36: Works offline, saves when back online
```
Recording already works without internet (fixes go to SQLite, uploads queue). Make the whole app usable offline:
(a) opening the app with no connection must not end at the "account error" screen: keep the last profile on the
phone and treat network failures as "offline", not as a profile error; (b) the Capture map and Start work offline
(Mapbox offline cache for the area around the player; recording never waits for the network); (c) a clear "Offline:
your activity will be saved when you're back online" state on the save screen and summary, and an offline banner;
(d) the upload queue retries on reconnect (NetInfo) instead of only on backoff; (e) every screen that loads server
data shows a cached copy or an offline state instead of spinning. Test in airplane mode on the phone.
```

### Step 37: Territory card per patch + other players' profiles (decision first)
```
Tapping a territory today shows the owner and their *total* area (`territories_in_view` returns one total per owner),
not the patch that was tapped. Owner's ask (2026-12-06): (a) the card shows the area of the tapped territory first,
then the owner's total area as a second line; (b) tapping the owner's name opens their player profile, which lists
the territories they hold (area of each, largest first; tap one → map flies to it). Decide with me first:
- What "one territory" is: a connected patch of the owner's cells. Shapes are stored per 1 km tile
  (`private.territories`), so a patch can span tiles: compute patches server-side (cell connectivity, or merge the
  owner's tile shapes that touch), either derived at rebuild time or on tap via an RPC like
  `territory_at(lng, lat)` → patch area + owner total. Bounded: a cap on patch size scanned / a precomputed patch id.
- What the profile shows: name, picture, level, total area, patch list (area only, or also a rough place name from
  `private.regions`?), friend button. Privacy: shapes are already public on the map, but a list of someone's patches
  in one place makes their usual areas easy to find; never activities, routes, times or cells. Who can open it
  (everyone vs friends), and whether privacy-zone cuts already keep homes out (they do for capture; check patches).
- Data path: definer in `private` behind an invoker `public` RPC, never ids of activities; the owner key the card
  uses must not be a raw user id if we can avoid it (leaderboards don't expose ids: reuse their approach).
- One profile everywhere (owner, 2026-12-06): tapping a player anywhere (territory card, leaderboard rows, feed rows,
  friends list, rivals) opens the same player profile, which also lists their activities. Which activities, and what
  each shows, is the owner's later decision: e.g. a per-activity public / private option (and a default), or reuse
  the feed rules (friends see finished unflagged ones; "everyone" only if `feed_settings.public` is on). Either way
  rows carry what the feed carries (type, name, day, distance, moving time, land claimed), never a route, place,
  exact time or note, unless the owner decides public activities may show a route (then privacy zones + start/end
  hiding first). Ask me before building this part; until then the profile shows territories + stats only.
Then build: RPC(s) + pgTAP, TerritoryCard (patch area big, owner total small, owner name as a link), a
`social/player/[key]` screen opened from every place above, strings in en.ts, a11y labels. Update
docs/game-design.md (tell me what changed).
```

### Step 38: Area units: km² by default, hectares as an option
```
Hectares are rarely used here. Today `formatAreaParts` (lib/formatArea.ts) shows m² under 1 ha, ha under 1 km², then
km². Change: a device preference `qabza.areaUnit` (`km2` | `ha`, default `km2`, through lib/preferences.ts) and an
"Area units" choice in Account (km² / hectares, radio pills like LanguagePicker). km² mode: m² for small areas (pick a
threshold with me, e.g. under 0.01 km²), then km² with enough decimals that small claims aren't "0.00 km²"; ha mode:
today's behaviour. Every area on screen goes through formatArea with the unit (summary claim, live estimate,
territory card, profile, leaderboards, feed, inbox, route projection, badges' `badgeMeasure` "1 ha / 25 ha", season
board), so a provider/hook supplies it instead of each caller choosing. Server stays in m² (XP rule stays per
hectare internally); push texts built in SQL that name ha switch to km² wording or a unit-free sentence. Spoken
labels (a11y) say "square kilometres" / "hectares", not the symbol. Tests for both modes and the thresholds.
```

### Step 39: Pins for my territories when zoomed out (owner idea, 2026-12-07)
```
Zoomed out, the player's own territory is too small to see (or not drawn at all, see step 34), so they can't find
it. Owner's ask: below a zoom threshold, show a pin / marker on each of *my* territories; tapping one flies the
camera in to that territory (fit its bounds, padded by TopBar + tab bar). Above the threshold the pins fade out and
the shapes show as today. Shape of it:
- Data: one marker per patch of my cells (same "patch" as step 37: build after it, or share its patch derivation),
  with a point inside the patch (`ST_PointOnSurface`, not the centroid, which can fall outside a ring), its bounds
  and area. Owner-only: an invoker RPC like `my_territory_markers()` reading `auth.uid()` rows, bounded (cap the
  count; precomputed at territory rebuild rather than on every call). Other players' territories get no pins:
  a pin per patch for everyone would point at people's usual areas.
- Map: a new `QabzaMap` prop (markers + `onMarkerPress`), drawn as a clustered ShapeSource (Mapbox `cluster`) so many
  patches merge into one pin with a count; tapping a cluster zooms to its expansion zoom, tapping a single pin fits
  that patch. Pin in the "mine" colour (magenta / the player's colour after step 33) with a non-colour cue (icon) too.
- Reduced motion: jump instead of fly. A11y: each pin is labelled with its area ("Your territory, 2.4 km²").
- Optional: an "all my territory" button that fits every patch. Pairs with step 34 (territory at every zoom + globe).
Tests: pgTAP for the RPC (owner-only, cap), unit tests for the zoom-threshold / cluster-tap logic.
```

## Deferred (not planned for now)

### Step 30: Pro tier (decision first, optional; deferred by the owner, 2026-12-02)
```
Ask me first whether to monetise at launch. If yes: which features are Pro (e.g. unlimited auto-built routes; safety
and privacy features are never Pro), price in PKR, store subscriptions (RevenueCat or expo-iap; review its data),
restore purchases, no dark patterns: free features never degrade, cancelling is easy, counters like "10 free uses
left" are honest and server-enforced.
```

### Step 31: Store release (deferred by the owner, 2026-12-02)
```
Skills: expo:eas-app-stores.
Store listings (Qabza: Claim Your City, English + Urdu), privacy labels / data safety form matching what we actually
collect (now including motion data, health imports, profile pictures), screenshots, account deletion link,
trademark check reminder (game-design.md §6), internal testing tracks.
Push delivery (moved from 26b-3, owner 2026-12-03; Android pushes need FCM): owner creates a Firebase project with the
Android app com.qabza.app (FCM only, no Firebase SDKs), `GOOGLE_SERVICES_JSON` as an EAS file env var (preview +
production), the FCM V1 key via `eas credentials -p android`, the Expo access token in Supabase Vault
(`expo_push_access_token`), APNs key on the paid Apple account; cloud `db push` of migration 19+. Then on a preview build:
a real push of each kind from a second account (taken batched, capture ready opens the activity, badge → Badges, level →
Profile, cold start from a tapped push); quiet hours; sign out stops pushes to that phone; uninstall removes the token
(DeviceNotRegistered); the same on iPhone with APNs.
```

---

## Progress

One ≤5-line handoff per finished step, newest last: what exists now, anything left undone, gotchas.

- Step 0 (planning, 2026-11-30): architecture decided (game-design.md §4). Nothing scaffolded. Docker Desktop must
  be started before step 3. Node on this machine is v26; step 1 pins the current LTS with Volta.
- Step 1 (monorepo, 2026-11-30): root npm workspaces, TS 6.0 strict base, ESLint 10 flat (type-checked) + Prettier,
  Vitest 5 projects, CI (.github/workflows/ci.yml), packages/shared with `trailPointSchema` / `activityTypeSchema`.
  Node pinned to 26.13.1 via `.nvmrc` + package.json `volta` field (Volta CLI itself isn't installed; local Node is
  26.3, fine for `engines ^26`). Prettier skips *.md and .claude/. Shell heredocs fail in this Windows Bash tool: write
  files with the Write tool.
- Step 2 (app shell, 2026-11-30): apps/mobile = Expo SDK 58 / RN 0.88 dev build (com.qabza.app), Expo Router root
  Stack → (tabs) NativeTabs (index=Map, record, profile), web target removed. App env lives in apps/mobile/.env (root
  .env.example moved there), parsed by src/lib/env.ts (all optional for now); app.config.ts imports it via `tsx/cjs`.
  ESLint: @eslint-react + react-hooks (eslint-plugin-react doesn't support ESLint 10). First Android build ~17 min;
  Windows needed ninja ≥1.12 in the SDK's cmake/3.22.1 (done, see QUICK_START). Step 4 adds the auth stack in src/app/_layout.tsx.
- Step 3 (Supabase, 2026-11-30): Supabase CLI **v3** (config is `supabase/config.jsonc`, not toml; root devDep, approved
  in package.json `allowScripts`). Migration 1: `private` schema, postgis + pgtap in `extensions`, `public.profiles`
  (display_name null until onboarding; owner select/update only; rows come from a security-invoker signup trigger run
  as supabase_auth_admin and go via the auth.users cascade). Extension check: pgmq 1.5.1, pg_cron 1.6.4; **no h3** (step 8
  grid decision). CI `database` job runs pgTAP + types drift. Stop other projects' stacks first (constellate was up).
- Step 4 (auth, 2026-11-30): email OTP (6 digits, 10 min, template in supabase/templates) → onboarding (name + unticked
  terms box; acceptance isn't stored yet, terms pages come before release) → tabs; Profile tab has sign out + delete.
  `public.delete_account()` (invoker) → `private.delete_current_user()` (definer, auth.uid() only); authenticated now has
  usage on `private`. Session: encrypted AsyncStorage + key in SecureStore. Env schema moved to lib/publicEnv.ts;
  Supabase URL/key now required. Google/Apple slot: buttons go in (auth)/sign-in.tsx, functions in features/auth/api.ts.
- Step 5 (map, 2026-12-01): `@rnmapbox/maps` 10.3 (Mapbox v11; no downloads token needed) only in features/map/QabzaMap.tsx
  (ESLint blocks it elsewhere); props are plain (`showUserLocation`, `following`/`onFollowingChange`, insets). Follow uses
  Mapbox `Viewport` followPuck, sent only after `onDidFinishLoadingMap` (earlier commands are dropped). Map is behind a
  foreground-only rationale (useLocationAccess). New config plugins need `expo prebuild -p android --clean`; after an .env
  change restart Metro with `--clear`. `emu_ui.py list` hangs once the map is up (animated puck): use screenshots/taps.
- Step 6 (recorder, 2026-12-01): features/activity: `RecorderEngine` (expo-location task + Android foreground service,
  `killServiceOnDestroy: false`); index.ts loads the recorder before the router. Fixes go to expo-sqlite
  (`qabza-activity.db`, `activities` + `points` with a `segment` per resume) as single atomic statements: exclusive
  transactions open a 2nd connection and hit "database is locked". expo-task-manager restarts a persisted task on launch
  in a separate headless JS runtime, so `isRunning()` can't tell a killed app: each point stores its `runtime_id` and
  recovery (`interruptedAt`) looks for a >60 s silent handover. Verified on the emulator, backgrounded + screen off.
  `scripts/gpx_playback.py` drives the emulator GPS; tab taps lag on the emulator (software map rendering), retry them.
- Step 7 (upload, 2026-12-01): migration 3 `public.activities` (owner-only select, no client writes) +
  `upload_activity` RPC → definer `private.insert_activity` (validates, drops single-fix segments, distance via
  ST_Length, idempotent on (owner_id, client_id)). App: SQLite migration 2 (upload_state/attempts/next_upload_at_ms/
  server_id), `uploadQueue.ts` (backoff 2 s→60 s cap, retry on foreground, no NetInfo), points deleted after upload.
  `npm run test:integration` runs in CI. A db reset orphans the emulator's session: Sign out on "Couldn't load your account".
- Step 8 (corridor capture, 2026-12-01): migration 4. Grid = 10 m cells in EPSG:6933 keyed (cx, cy), covered by centre
  (§7 q3 decided). `private.capture_config` (per type), `clean_trail` → `trail_corridor` → `area_cells` →
  `capture_corridor(activity_id)` (idempotent; captured / kept / challenged into `private.activity_captures`;
  `public.cells` owner-read). 10 km diagonal ≈ 0.3 s. Not wired to uploads yet (step 10's worker calls it).
- Step 9 (loop capture, 2026-12-01): migration 5. Loops = interior rings of each clean piece buffered by half of
  `loop_close_distance_m` (20 m), grown back and unioned (`private.trail_loops`); no min loop size (§7 q4, user call;
  `min_loop_area_m2` = 0 knob, no min loop length needed). `capture_corridor` → `private.capture_activity` (corridor ∪
  loops, sets `activities.loop_area_m2`). pgTAP `loop_capture.test.sql` has `pg_temp.leg`/`square` helpers.
- Step 10 (capture worker, 2026-12-01): migration 6. Jobs table `private.capture_jobs` (trigger-enqueued, not pgmq: needs
  `ended_at` order) + two pg_cron jobs calling `private.run_capture_worker()` every 10 s; jobs defer while an earlier
  nearby job is queued or a 5 km region try-lock is held; 5 attempts with backoff, then status `failed`. No cap on loop
  size/time (owner's call). `public.capture_results` (owner-read, Realtime) → summary's CaptureResultLine. Emulator: GPX
  playback faster than ~2× reads as vehicle speed and earns almost nothing; the new summary line wasn't checked on screen.
- Step 11 (contest rules, 2026-12-01): owner chose **most recent claim wins, no decay** (§3/§7 updated). Migration 7:
  `claim_is_newer` + one function per rule (`claim_unclaimed_cells`, `keep_own_cells` refreshes own claims,
  `contest_cells`) called by `capture_activity` (now returns captured/kept/taken/too_late; re-runs keep recorded
  outcomes). `capture_results.challenged_m2` → `taken_m2` + new `too_late_m2`; app summary shows both (not checked on
  screen). pgTAP `contest_rules.test.sql` covers every §3 row, ties, late uploads, loops. Big loops steal: accepted.
- Step 12 (territory layer, 2026-12-01): migration 8. `private.territories` = per 1 km tile + owner smoothed shapes, rebuilt
  by `capture_activity` (now = `capture_cells` + rebuild of tiles within 20 m margin of changed cells; lock box grows by the
  margin). `public.territories_in_view(west,south,east,north,zoom)` (definer behind invoker) → shapes/name/total area, ≤300
  owners, ≤25 km view. App: `features/territory` + QabzaMap layer; viewport via `onCameraChanged` (onMapIdle never fires: the
  pulsing puck). Seeded 200-player city: z15 ~90 ms, z13 ~340 ms, z12 ~1 s. `seed_territories.py --clear` before tests.
- Step 13 (history + profile, 2026-12-01): migration 9: invoker RPCs `my_activities` (keyset pages ≤100), `my_activity` (trail
  GeoJSON, no fix times) and `my_stats` (own cells × 100 m²); time shown = moving time (segment first→last fix). Profile tab is
  a Stack (index, activity/[id], account; sign out/delete moved behind the "Account" header button). QabzaMap gained segmented
  `trail` + `fitBounds`. Realtime topics are unique per watcher (two maps crashed). `seed_history.py` = worst-case data;
  checked on the emulator (empty, 1,284 rows, 40-char name). Not done: summary sheet doesn't link to the new detail.
- Step 14 (privacy + retention, 2026-12-01): owner chose strict zones (100–1000 m, max 5, retroactive) and 30-day raw
  trails with routes kept until deletion (§5). Migration 10: `public.privacy_zones` (insert only via `add_privacy_zone`
  → definer `apply_privacy_zone`: strips trails/routes, releases own cells, rebuilds tiles under blocking region locks);
  `prepare_activity` trigger stores `moving_s`, strips zone fixes and sets `route`; `trail`/`accuracies_m` nullable;
  hourly `expire_raw_trails` cron; `export_my_data`. App: Account → "Privacy zones and your data" (zones, add on map, export).
- Step 15 (anti-cheat, 2026-12-01): owner chose to drop mocked fixes (not void the activity) and generous vehicle speeds.
  Migration 11: `activities.flags` (+ copied to `capture_results.flags` by trigger), `insert_activity` drops `mocked` fixes
  (missing = false; all mocked → stored with no trail), `private.trail_motion` (vehicle: both 30 s halves fast, dilated;
  accel over 10 s windows; lone spikes skipped) sets flags in `prepare_activity` and drops fixes in `clean_trail`. App:
  SQLite migration 3 `points.mocked`; reasons in summary, history row and detail (checked on the emulator).
- Step 16 (visual identity, 2026-12-01): dark-only "Night claim" look, written up in docs/DESIGN.md. Tokens in `src/theme/`
  (contrast-tested), `components/ui` primitives (AppText, PressableScale, Card, StatTile…) on every screen, Space Grotesk via
  `useFonts`. Basemap = `qabzaNightStyle.ts` (style JSON, territory under `road-label`). Icons come from `scripts/brand_icons.py`.
  `ClaimMoment` stamps + Success haptic. Pace clip fixed (no shrink-to-fit). Emulator: the map freezes after a
  background → `am force-stop` + relaunch. Pre-existing: `seed_history.py` fails a step-14/15 constraint; fix it in 17.
- Planning (2026-12-01): owner picked palette "Truck Art" + logo "Compass Q" (values and R1/R2 prompts in
  docs/redesign-prompts.md; they supersede step 16's saffron/sky). Old steps 18–21 are now 27, 29, 24, 31; new steps
  18–26, 28 and 30 add the reference app's features (screenshots in gitignored `example/`). Most are decision-first.
- R1 (Truck Art tokens, 2026-12-01): owner chose dark + light (system). `useTheme()` / `makeStyles()` in `src/theme`
  (every component converted; nothing reads colours at module scope), `colors.dark/light`, CVD + contrast tests for both.
  Light magenta/turquoise deepened (#94004A / #0B8E7A; spec pair collapses for deutan). `qabzaMapStyle.ts` = Night + Day.
  Big Shoulders 800/900 for display + metricLarge; Space Grotesk kept for row numbers. Compass Q icons rendered.
  Not checked on the emulator yet (no build in this chat): R2 walks every screen in both schemes.
- R2 (Truck Art on every screen, 2026-12-01): walked all screens on the emulator in dark + light and at 2× text. Caps
  display headings + `overline` labels, pill buttons, marigold selected chips, summary leads with the claimed area
  (`ClaimMoment` metricLarge; `LiveStats compact`), territory card restyled, `colors.shadow`. Fixed: camera snapped back
  to the player after a light/dark swap (QabzaMap restores it on style load), Android icons clipped at large text (`Icon`),
  stat labels broke mid-word (`useScaledBasis`), map notice under the compass, `seed_history.py` (moving_s/route).
  Left: the native Android Alert dialog keeps the system's teal buttons (needs a theme config plugin, step 17).
- Step 17 (field-test tooling, 2026-12-01): owner chose to skip all device testing (phone and emulator) until the app is
  built: the field test, config tuning, anti-cheat check and expo-location vs paid engine decision moved to step 26b.
  Built: `plugins/withAndroidDialogTheme` (Alert `colorAccent` + surface per scheme; checked via `expo config --type
  introspect` only), `plugins/withLocalCleartext`, battery guide screen (Account, Android only, own maker first,
  dontkillmyapp links), `scripts/field_report.py`. Not seen on screen yet; existing `android/` needs `prebuild --clean`.
- Step 18 (welcome, tour, Urdu, 2026-12-01): owner chose Western digits in Urdu and an automatic reload on language switch.
  `src/i18n` (en/ur strings typed, `useStrings`, `qabza.language`, forceRTL + `reloadAppAsync` with a 15 s loop guard),
  every string moved; Noto Nastaliq type scale; start/end layout; `sourceChecks.test.ts`. Welcome hero → sign-in
  (`?mode`), placeholder legal pages (`legal/[doc]`), 6-card tour (`qabza.tourSeen`, Account → How Qabza works), map area
  chip. New plugin (expo-localization) → `prebuild --clean`. Nothing seen on screen: checks listed in 26b.


- Step 19 (recording v2, 2026-12-02): pre-start panel (type, `RouteSlot` placeholder for step 21, options sheet, countdown),
  live claim estimate (`claimEstimate.ts`), "Start moving" chip, hold-to-finish → save screen (auto name from strings, note) →
  summary links to the detail. `modules/qabza-motion` (Kotlin AR receiver / Swift CoreMotion) → per-segment hints; server drops
  vehicle segments + flags `phone_vehicle` (migration 12). New native module → `prebuild --clean`. Restored local DBs may lack
  migration 12: `npx supabase migration up` (not reset). Nothing seen on screen: checks listed in 26b.
- Step 20 (activities tab + inbox, 2026-12-02): migration 13: `my_activities` gained `search` / `activity_type` /
  `started_from` / `started_before` (keyset unchanged), `rename_activity` + `dismiss_inbox` (definer behind invoker, ≤100 ids,
  only rows in the inbox), `my_inbox` with `inbox_reason` (capture_failed, flagged, privacy_zones, too_short, too_late; kept own
  cells counts as earned), `activities.inbox_dismissed_at` (cleared by `requeue_capture`). Profile = SegmentedControl (Activities
  default; Progress = stats until step 23). `components/ui/ChipGroup` (RadiusPicker uses it). Nothing seen on screen: checks in 26b.
- Step 21 (routes I, 2026-12-02): owner chose Mapbox Directions (per leg, behind `RoutingProvider`). Migration 14:
  `public.routes` (owner-only; `save_route` / `rename_route` definer behind invoker, `my_routes`, RLS delete), zones cut by
  `prepare_route` + a `privacy_zones` insert trigger, `project_route_capture` (no writes), corridor/loop maths moved into
  `private.line_corridor` / `line_loops` (capture unchanged). App: `features/routes`, `app/routes/` (index, draw), `RenameField`
  (was RenameActivity), `mapColors.plan`, QabzaMap `onPress` / `plannedRoutes` / `waypoints`. Nothing seen on screen: checks in 26b.
- Step 22 (routes II, 2026-12-02): owner deferred sharing (moved to step 24; public, no per-route option). No migration.
  Routes → Build a loop (`app/routes/auto`, `AutoLoopScreen`): `autoLoop.ts` = 3 candidates (waypoint square on a circle
  through the start, one `RoutingProvider.path` call each, resized once if >20 % off), "prefer new land" scores them with
  `project_route_capture`. QabzaMap gained `frameBounds`; `useSaveRoute` shared with Draw. 26b checks: build/new loop/save
  near me + map centre, failure messages, camera framing, Urdu + 2× text. Local typecheck: typed routes list `/routes/index`.
- Step 23 (progress, 2026-12-02): owner chose XP = 10/km + 10/ha new + 15/ha taken (uncapped), a daily streak bonus
  (+10 %/day to +50 %, Asia/Karachi days) and levels ×1.2 from 100 XP, no cap. Migration 15: all derived in
  `private.my_progress` (definer behind invoker), `activity_captures.from_owner_id` for rivals (null before step 23),
  `area_held_bests` trigger, `avatars` bucket (JPEG ≤ 512 KB). App: `features/progress` (ProgressSegment moved there),
  picture in the Profile header; deleteAccount removes it first. Nothing seen on screen: checks in 26b.
- Step 24 (social, 2026-12-02): owner cut scope to friends by invite code + leaderboards (week = new + taken since Monday PKT,
  all time = held now) by everyone / friends / place (rough city boxes, real outlines for v2) + pictures readable by all; clubs,
  private games, shared routes deferred. Migration 16; `features/social`; Progress → Leaderboards / Friends. Held board ~270 ms,
  places ~480 ms on the 715k-cell seed (cache totals if it grows). 26b: boards/places/friends/invite link/share, Urdu + 2× text.
- Step 25 (seasons, 2026-12-02): owner chose non-cash only, calendar-month seasons (no reset), automatic weekly city
  competitions, skins unlocked by badges and seen by all. Migration 17 (`gained_cells`, `season` board, `finalize_contests`
  cron → season/competition results, `competitions()`, `my_badges`, `my_skins` / `set_territory_skin`, `territories_in_view.skin`);
  `features/seasons`, `useRemote` → `lib/`, skin tiles via `scripts/skin_patterns.py` (map `Images` + pattern layer). 26b: season
  card, competitions, badges/skins picker, skin patterns on both basemaps over mine/others + 2× text/Urdu; `competitions()` speed on the seed.
- Step 26 (watch sync, 2026-12-02): owner chose Health Connect first (HealthKit → step 29), full territory from trusted
  apps only, new workouts only, overlaps skipped. Migration 18 (`activity_source`, `trusted_import_apps` + `import_apps`,
  `import_activity` 22023 / 23P01, `upload_activity` + source). `features/sync` (WorkoutSource, healthConnect.ts only
  library import, runner, `workout_imports` SQLite log), Account → Watches and apps, inbox section. minSdk now 26.
  26b: prebuild --clean, sync screen states, route prompts, real watch import, package names, Urdu + 2× text.
- Step 26b-1 (emulator checks, closed early 2026-12-02): owner moved device testing (26b-2 field test + the unchecked
  26b-1 items, now 26b-3) to after step 29 and deferred 30–31; next is step 27. Fixed: Urdu paused (`offeredLanguages =
  ['en']`), compass double-mirrored in RTL, segment labels truncated at 2× text (wrap), skins only after a far pan (map
  refetches on focus), invite link with Friends open. Checked OK in dark at 2×: welcome, sign-up, tour, map + seed city,
  Progress, boards, friends, competitions, skins, Health Connect permission states. Places board 0.8–1 s on the seed.

- Step 27 (cloud plumbing, 2026-12-02): cloud Supabase `qabza` (Fitness org, Free, Mumbai, ref in `supabase/.temp`), all 18
  migrations pushed (cron, regions, skins, Realtime checked); auth = 6-digit / 10 min codes via Gmail SMTP + code template
  (Free blocks templates without custom SMTP), Google (Web + debug Android client, skip nonce). App: SocialSignIn (Google
  native sheet; Apple iOS-only behind `EXPO_PUBLIC_APPLE_SIGN_IN=on`, nonce), Sentry EU via `lib/telemetry.ts` + scrubber,
  EAS `@abdulrafey16504/qabza` (eas.json profiles, channels, `scripts/eas_env_sync.py`). Not seen on a screen: 26b-3 list.
- Step 28 (notifications, 2026-12-02): owner chose taken pushes batched (≤5/day, ≥1 h apart), quiet 22:00–08:00 PKT (not
  capture ready), "challenge done" = badges + level ups, pg_cron + pg_net sending, asking in onboarding (unticked) + Account.
  Migration 19 (`notifications` + `notification_settings` + `push_tokens`, capture trigger, `progress_seen` checks, `due_pushes`
  / `send_pushes` / `read_push_responses`, `run_notifications` cron each minute, export). App: `features/notifications`
  (`pushClient.ts` only expo-notifications import), bell on the map, `app/notifications` (list, settings), app version 1.1.0.
  Not done (owner): Firebase project + `GOOGLE_SERVICES_JSON` EAS file var + FCM V1 key, Expo access token in Vault, cloud
  `db push`. Nothing seen on a screen: 26b-3 list.
- R3 (UI rework, 2026-12-03): tabs Me · Capture · Social (`app/(app)/` group holds the recorder; iOS NativeTabs, Android
  `FloatingTabBar` + `useTabBarInset`), `TopBar` / `MapPanel` / `StatusChip` / `BackButton` etc. in `components/ui`, routes and
  planning on full-screen maps, `LevelHero`, Social feed (migration 20: friends by default, opt-in "Everyone", off by default),
  inbox cards (migration 21: `my_inbox` + distance / time), Join / Sign in layouts. Cloud needs `db push` of 20–21. 26b-3: iOS
  native tabs + Liquid Glass, Android bar at 2× text, feed with real friends. `social.test.sql` fails if local players exist.
- Step 29 (iOS parity, 2026-12-03): /ios-sync done. HealthKit = second `WorkoutSource` (`healthKit.ts`, the only
  `@kingstinct/react-native-healthkit` import; read-only, no background delivery), migrations 22 (`healthkit` source) + 23
  (trusted bundle ids; owner added Strava on iOS), per-source sync settings + strings, Watches and apps on iOS. Fixed: Apple
  sign-in entitlement was always added (`withoutAppleSignIn`), generic Face ID / Always-location strings, iOS tab inset
  (0 + `NativeTabInsetProbe` for the map dock). New `ios-unsigned.yml`; app 1.2.0. Next: 29b iOS extras (new chat).
- Step 29b (iOS extras, 2026-12-03): owner chose Live Activity + Apple Health write (home widget skipped: App Groups). Live
  Activity is native SwiftUI (`targets/live-activity` via `@bacons/apple-targets`, no entitlements; `expo-widgets` needs an
  App Group) driven by `modules/qabza-live-activity` from `useLiveActivity` in ActivityProvider (attributes duplicated, a
  test keeps them equal). Health write: opt-in `saveToHealth` in `qabza.workoutSync`, written once at Save
  (`healthExport.ts`), own bundle id skipped on import. App 1.3.0; workflow input `live_activity`. The
  `ios-unsigned` run failed at config (no repo variables set yet), so the Swift is uncompiled: 26b-3 starts there.
- Step 26b-3 (remaining checks, 2026-12-03): emulator done. iOS run 47008684203 green. Fixed: HC route permissions + null pageToken loop,
  territory taps swallowed map taps (routes), back on cross-tab pushes (`withAnchor`), keyboard taps, AppCompat dialog surface,
  dock pill overflow (`layoutStyle`). Seen: HC trusted / overlap / untrusted, GPX loop claimed (1×; 2× breaks walk speed), offline
  Upload now, notification switches, light mode. Owner-only, still open: iPhone install + 29/29b checks, step 27 Google sign-in +
  Gmail code, Sentry crash (preview build); step 31: Play HC declaration lists exercise routes. Next: 26b-2 field test.

---

**Last Updated**: 2026-12-07
