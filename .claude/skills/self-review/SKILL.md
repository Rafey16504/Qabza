---
name: self-review
description: Review the current Qabza branch before it is pushed or a PR is opened (local gates, app/Supabase/PostGIS/location-privacy checklist, docs sync, PR description), then update this checklist with anything new the review taught. Use before every push or PR in Qabza, or when asked to self-review.
argument-hint: '[base-branch]'
---

# /self-review (Qabza)

Review the current branch the way its PR should be reviewed, before it is pushed. Report findings; don't edit code
unless asked. If asked to fix findings, fix them, then run this review again. Finish every run with step 6.

Sources: `CLAUDE.md`, `.claude/CODING_PRACTICES.md`, `.claude/ARCHITECTURE_MAP.md`, `.claude/QUICK_START.md`,
`docs/game-design.md`. A rule in `CODING_PRACTICES.md` the diff breaks is a finding even if this file doesn't repeat it.

## 1. Scope the change

```bash
git fetch origin main --quiet
BASE=$(git merge-base origin/main HEAD)      # or the base passed in $ARGUMENTS
git diff --stat $BASE; git diff $BASE
git ls-files --others --exclude-standard     # untracked files: read the ones that belong to the change
git branch --show-current
```

- One branch per step from the latest `main`: `step-<N>-<slug>` for build-plan steps, else `fix/…`, `docs/…`, `chore/…`.
- Exceptions: all marketing work stays on `marketing` and all graphify work on `graphify`; neither is deleted on merge.
- A `package-lock.json` change must come with the `package.json` change that caused it (CI runs `npm ci`).
- Stray files: screenshots, scratch scripts, debug output, recorded GPX of the owner's real routes, `.ios-build/`,
  generated `android/`/`ios/`. Any `.env*` other than `.env.example` staged is 🔴.
- `docs/graphify/` changes go in their own `chore: refresh knowledge graph` commit.

## 2. Load the requirements

What was asked in the conversation, plus the parts of `docs/game-design.md` the change touches. If a change builds on
one of its open questions without a recorded decision, that's 🟡. With no stated requirement, say "not verified".

## 3. Run the gates

| Gate | Command | When |
|---|---|---|
| typecheck | `npm run typecheck` | Always |
| test | `npm test` | Always |
| lint / format | `npm run lint`, `npm run format:check` | Always |
| db | `npm run test:db` | Anything under `supabase/` changed (local stack running; **never `db:reset` without asking**) |
| app | Run it on the emulator (or `/run`) | UI or location changes; play back a GPX route for capture changes |

Use the real commands from `QUICK_START.md` if they differ. A gate that couldn't run goes under "Not verified".

## 4. Review against the checklist

**Severity:** 🔴 must fix (bug, security/privacy hole, data loss, broken gate) · 🟡 should fix before merge
(rule broken, missing test, doc out of sync) · 🔵 optional. Every finding cites `file:line` and a concrete failure.

**A. Correctness** — edge cases, error paths, async races, units (metres vs degrees, m² vs km²), lng/lat order.

**B. Capture & geometry** — computed on the server, never trusted from the client · `geography` for distances and
areas · `ST_MakeValid` on loops · tuning values in the one config place with units · low accuracy and impossible
speed earn nothing · re-processing an activity is idempotent · contests touch only the cells covered · GiST indexes ·
fixture tests (line, loop, figure-eight, drift, teleport, opposite sides of a building).
Cells come only from `private.area_cells` (10 m EPSG:6933 grid) and, for loops, `private.loop_cells` (≥ 25 % inside, never
with the centre in a zone; tested against a brute-force share of every square) · ownership writes claim first (`on conflict do
nothing`) and classify after, so a concurrent capture can't record a cell it didn't get · plpgsql where a function
needs its own intermediate state (SQL function bodies are parsed whole: no temp table created in the same body).
Contest rules: one function per rule, ownership changes only when `private.claim_is_newer` says so (order-independent),
rule CTEs lock rows they read (`for update of cl`) and report wins from the update's `returning`, re-runs keep recorded
outcomes; a changed `capture_activity` return type means updating every `results` temp table in pgTAP.
Loops come from one cleaned piece at a time; a pause/gap is one piece only when resumed within
`pause_join_distance_m` and nothing between was dropped as cheating (motion, step check, `trail_cuts_ms` from upload),
and the phone's `trailJoin.ts` mirrors that rule. Jitter (within the accuracy radius of the last kept fix) is dropped
inside each piece after joins, and under `min_capture_distance_m` of cleaned trail nothing is captured; capture test
fixtures must walk ≥ 50 m, and `claimEstimate.ts` mirrors both.
Every phone view of the trail (live distance, drawn line, its dot, "Start moving") drops standing jitter with
`stats.ts` `jitterRadiusM` (the server's 5–15 m), never a flat step: indoor Wi-Fi / cell fixes hop 3–13 m at rest
(`scripts/gps_rest_check.py` on the S22); test with resting fixtures at ~17 m accuracy.
A new rule that drops fixes in `clean_trail` (e.g. one-jump `hops`) counts in the dropped tally (blocks joins), is
mirrored in `claimEstimate.ts` fed fix by fix (a held fix may wait for the next), and agrees with it across gaps/pauses.
Capture SQL that walks every fix: time it on a six-hour trail (21,600 fixes) against the previous version; never
subscript a geometry array per row in SQL (`arr[k]` on a varlena array is O(n) each: 2 s became 2 min). The capture area comes only from
`private.capture_area` (loops with no outer strip + corridor of trail farther than `loop_close_distance_m / 2` from any
loop, tail ends linked to the loop; zones cut after, never before), shared with `project_route_capture` (same 50 m minimum); laps are tested with drift (the loop
follows the innermost lap, no ring outside); `activities.loop_area_m2` is rewritten identically on re-runs; area assertions allow for the
half-cell edge bias of centre sampling on grid-aligned fixtures. With the ~11 m corridor a fixture along a grid row claims one or two
rows depending on its offset: compare such fixtures with their own cell count, or walk them off the grid (step 54).
Capture worker: jobs run in `ended_at` order and defer (try-locks, never wait) on earlier nearby jobs or held
regions; status changes only in the worker; pgTAP scopes cells/jobs to its own activities, since pg_cron commits
real work while tests run; new player tables are added to the `account_deletion` cascade test.
Territory: shapes only from `rebuild_territory_tiles` (a pure function of cells in tile + margin), rebuilt for every tile
within `margin_m` of a changed cell, tiles nested in the lock regions (and the lock box covering the margin) · the
viewport RPC returns no ids/timestamps and stays bounded · pgTAP never rebuilds or scans every tile (a seeded city
makes it slow and wrong); clear `scripts/seed_territories.py` data before `test:db`/`test:integration`.
A tile's owners are shaped together (step 43): no closing adds another owner's cells or contested space, own cells always
in; a shape change is checked for overlap = 0 and timed + sized on the 200-player seed (rebuild, stored, z13/15/17 payload).
Anti-cheat: caught fixes earn nothing *and* flag the activity (`activities.flags`, copied to `capture_results`); a new
check adds an `activity_flag` value plus its sentence in `activityFlags.ts` · flags are set once at insert, drops are
recomputed from the stored trail (idempotent) · lone GPS spikes never flag an honest player · speed checks use
straight-line distance over a window (path length over jittery fixes inflates speed).
Speed limits move server and phone together (`max_speed_mps` = `maxPlausibleSpeedMps`, hops + spikes use them) and keep
`sprint_limits.test.sql` green (sprints/intervals pass, slow car caught) · a new `activity_type` = enum in its own
migration, a `capture_config` row (old pgTAP config arrays gain an element), and a local SQLite table copy with foreign
keys off (`activityDb.ts` `tableCopies`: a plain drop cascades away every stored fix).
Motion hints: only confident, sustained vehicle stretches split and drop; a native sensor's sample cadence matches what
`motionSpans` assumes on both platforms (iOS reports changes only) · new `activities` columns can make `join ... using`
queries in older pgTAP files ambiguous: run the whole `test:db`.
Sensor evidence that can drop fixes (step 48 cadence): a sensor that stops reporting must read as "unknown", never as
"nothing happened" (a step-free tail with no steps after it never becomes a vehicle) · it needs a second signal to agree
(motion not on foot) · the client may only lose land with it; anything it raises (on-foot limit) matches the motion hint.
Imports / new trail sources: capture drops fixes with a null accuracy (null never passes the cutoff), so a source
without accuracies must store a configured value (`import_unknown_accuracy_m`) or it silently earns nothing · imports
pass the trusted-app and overlap checks server-side (22023 / 23P01), never only on the phone.

**C. Location & privacy** — raw trails readable only by their owner (RLS + test) · privacy zones applied before
storing/showing · tracking only during an activity, stopped when it ends · no coordinates in logs/analytics ·
permission denied/"while using" paths work · purpose strings explain why.
Zones: anything new derived from a trail (per-fix arrays, routes, cells) goes through `private.strip_zones` /
`without_zones` and the retroactive `apply_privacy_zone` · nothing reads the raw `trail` for display or stats (it's
nulled after 30 days; use `route`, `moving_s`) · planned routes and projections cut zones too (`prepare_route`, the `privacy_zones`
insert trigger, `project_route_capture`), and a definer that reads others' cells returns areas only, never owners ·
anything that sends the player's current position to a third party (e.g. a loop start to Mapbox) is written in game-design §2 · new cron jobs are excluded in the contest "no decay" test only if they
never change ownership · clipped routes end on the zone edge, so pgTAP distance checks need a small tolerance.

**D. Supabase** — new migration (merged ones untouched) · RLS on with `(select auth.uid())` checks, `using` +
`with check` on update · column grants keep ids/owners/timestamps out of client control · `anon` gets nothing ·
`private` schema helpers · pgTAP tests for every new table/function.
Trigger functions run as the calling role (signup = `supabase_auth_admin`): invoker functions need narrow grants,
checked in pgTAP with `has_*_privilege` (tests can't `set role supabase_auth_admin`) · generated DB types match
(`npm run db:types`, CI diff).
Every new player table cascades from `auth.users`/`profiles`, and the `account_deletion` pgTAP test covers it · any
`security definer` has a written reason, no user-id argument (acts on `auth.uid()`), lives in `private`.
pgTAP assertions scope to the test's own rows (the local DB has real sign-ups; never count a whole table), nor snapshot one: pg_cron commits
while tests run).
Storage files don't cascade (SQL can't delete `storage.objects`): a bucket the player writes to is emptied through the
Storage API before `delete_account` (integration-tested) · private player tables (e.g. `area_held_bests`) join the
cascade test too · no table grants in `private` (the account_deletion test checks): read private tables from a
stated-reason definer behind an invoker RPC.
Social/boards: definers return names, picture paths and areas only (no ids except your own friends', no cells or
times) · players are found by code, never by name · weekly sums skip flagged/failed activities · a new player-to-player
table joins the cascade test both ways · a policy that widens reads (avatars) updates the older tests that asserted it
was closed · a list hook never shows the previous filter's rows while the new one loads.
Seasons/competitions: every "land gained" board reads `private.gained_cells` (no copy of its filters); results tables
are written only by `finalize_contests` (idempotent, tested with a `p_now`); new private player tables join the
`account_deletion` cascade test; a new cron job is added to the contest "no decay" exclusions only if it never changes
ownership · skins draw under the territory outlines and a changed `territories_in_view` result updates its pgTAP shape.
Anything `anon` may call (step 56: `app_min_version`) is one named function with a written reason, returns no player
data, and pgTAP asserts anon still reaches nothing else · a new client error code (e.g. `QB426`) is classed in
`uploadPolicy.ts` as retry or permanent on purpose, tested in both upload queues' paths. A changed RPC signature (drop + create) breaks `has_function_privilege('…(old args)')` strings in older pgTAP files: grep
`supabase/tests` for the old signature · player edits on `activities` go through owner-only RPCs (no update grant).
Notifications: rows written only by the server, read through definer RPCs that return names/areas (never another
player's activity id); pushes opt-in per type with no location in text or data, timing tested with a `p_now`; pgTAP that
sends checks only its own tokens/requests (pg_net queues are shared) and a new cron job joins the "no decay" exclusions;
a new definer that switches `request.jwt.claims` to reuse an auth.uid() function restores them (tested).
Push UX (step 53): only a switch turned on prompts or registers; a failed token isn't retried per switch; the iPhone
local fallback (`pushDelivery`) mirrors due_pushes rules in `localPushes.ts` (tested), shows nothing on a phone's first
check, and resets on sign out after any running check; a new public env name also goes in `ios-unsigned.yml` if pinned.
A notification setting that isn't a push type (quiet hours) lives outside the types object (`turnedOn` walks its keys)
and gets its own RPC, so installed builds' calls keep working and never reset it; check it on an EAS Update before PR.
Cron cost (Free instance Disk IO): every pg_cron run writes `cron.job_run_details` ~5 times in separate commits, so a
new job runs no more often than it must (sub-minute only with a stated reason), and an idle pass writes nothing (check
for work before temp tables or updates); `prune-cron-history` keeps the run history short.
Feed (R3): rows carry names, type, day, distance, time and land only (no route, place, time, note, id); "everyone" =
opted-in players only; offset paging capped in config; name search only within rows already visible · a new player table
joins `account_deletion.test.sql` even when its own file tests the cascade · board/feed pgTAP that asserts exact rows
fails while local players exist: confirm a failure by re-running the file with `delete from auth.users` inside a
rolled-back transaction before calling it a bug.

**E. App** — feature-first folders, thin routes, `@/` imports, Zod at boundaries, no `any`, no secrets in
`EXPO_PUBLIC_*`, accessibility (labels, 44pt, contrast over the map, not colour-only), safe-play rules.
`app.config.ts` changed → `cd apps/mobile && npx expo config --type public` loads (TS imports need `tsx/cjs`) · new
public env names added to `src/lib/env.ts` by literal name · generated files (`expo-env.d.ts`, `.expo/`, `android/`,
`ios/`) ignored by git, ESLint *and* Prettier: run `format:check` after `expo start` has run once. Lint also with
`expo-env.d.ts` moved aside (CI never has it; `src/expo-types.d.ts` stands in) since a lint pass can differ.
Maps: only `features/map/QabzaMap.tsx` and its `LiveTrailLayers.tsx` import the map SDK (ESLint `no-restricted-imports`); wrapper props stay plain
(`LatLng`, no SDK types) · map commands wait for the map to load · viewport from `onCameraChanged` + settle timer
(`onMapIdle` never fires while the puck pulses) · an effect cleanup must not abort a fetch for an equivalent view · new config plugin → check its output in `npx expo config --type introspect --json` (`_internal.modResults.android`:
colors + colorsNight, styles, manifest), then an emulator test after `expo prebuild -p android --clean` (a stale
`android/` silently lacks it); a plugin that loosens security (cleartext) applies only under its stated condition · location prompts foreground-only until step 6.
Recorder: only `engine/expoLocationEngine.ts` touches expo-location's task; each fix hits SQLite before anything
reads it · every lifecycle path (start/pause/resume/finish, and an *interrupted* activity: expo restarts the task
at launch in a separate headless runtime, so `isRunning()` is not proof it survived) banks time and bumps the segment correctly · Android notices: a channel's importance can't be raised once created (use a new channel id), a lock-screen-public notice
holds no place, the notification permission is asked before the first recording needs it, and the notice goes when
recording stops (no late re-post); a live re-word (`update`, step 49) never re-posts a hidden or swiped-away notice and its stats win over the engine's fixed text · a permission question writes its `qabza.*Asked` flag on either answer and is
never re-shown from system state alone (Android keeps "While using" askable); later, a quiet line, not a screen · emulator check with
`scripts/gpx_playback.py`, app backgrounded and screen off (`KEYCODE_SLEEP`) · local trails wiped on sign out.
An Android bug around launch, push taps or intents is checked on a release APK (debug builds load at once, without
expo-updates): killed in the background (`am kill`), swiped away and running, each with a tap (`withHeldIntent`).
A system switch turned on from a dialog (Location) reads as off for a moment: poll it for a few seconds after a yes, never
after a no, and retest on a real phone.
Voice directions (step 50): speech only through `voiceOutput.ts` (audio focus / session held only while speaking: music
ducks, never stops), fed by the sink like `liveClaim` with a silent catch-up; never a direction back to the route; string
keys named `left`/`right` trip the RTL source check (use `turnLeft`).
Native code never fails silently: a `catch` that returns without speaking/acting reports a code the JS side logs
(`logCode`), and a missing optional module is logged once (B10: the iPhone was silent with no trace).
Live estimate (step 42): one estimator per JS runtime (`liveClaim.ts`), fed by the sink and the screen through one queue;
its first read in a runtime catches up silently (no repeated loop alerts after a restart); per-fix work stays bounded by
the ground covered, not the duration (time 3 h of drifting laps); loop alerts carry no place.
Phone code that matches server cells by key uses `claimGrid.project` (exact ellipsoidal EPSG:6933, tested against
PostGIS values) and is integration-tested with real server cells · land-fence searches (step 44) run only when the trail
returns to land, timed on 3 h over dense land; server fence timed with ~30k land cells against no land.
"Loop closed" is said later than capture closes a loop (Phase B): announcing needs a touch that winds around that loop, land
reached, or a pause/finish, never only "the loop was found" or a quiet flush; lists kept per cell are capped (time 3 h of
standing jitter, not only laps).
Estimator tests feed fixes one by one as the phone does, not only in one batch (a single batch hid a fence that never
closed live); a search the throttle holds back is flushed once fixes stop (pause), so the number is right before Save.
Uploads: trails reach the server only via the `upload_activity` RPC (no client insert grant), idempotent per client
id; the queue retries transient errors and stops on validation codes; logs carry error codes, never payloads; local
points are deleted only after the server confirms · emulator check offline→online with
`adb shell cmd connectivity airplane-mode enable|disable` · integration tests (`npm run test:integration`) pass.
A screen that refetches on return reads `useIsFocused` and forgets its last fetch while away (no setState in a focus effect).
History/profile: own data only through the invoker `my_*` RPCs (pgTAP: another player's id returns nothing) · a screen
mounted twice (two maps) must not share a Realtime topic · a screen-long Realtime watcher recovers from a dropped
connection (reopen with backoff via `keepWatching`, or poll): test offline→online on the emulator · a refresh on focus must not cut a paged list back to page 1 ·
a filtered list resets (never merges) when its filter changes · bulk actions (dismiss all) send the ids on screen · styled `Pressable` navigates with `router.push` (`Link asChild` drops function styles) · stress the UI with
`scripts/seed_history.py` (empty, 1,284 rows, 40-char name, huge totals), then `--clear`.
iOS (step 29): new entitlements a free Apple ID can't sign are stripped in both `apps/mobile/.eas/build/ios-unsigned.yml`
(the EAS build, step 57) and the fallback `.github/workflows/ios-unsigned.yml` (Expo can add one just
because a package is installed: check `npx expo config --type introspect` entitlements) · iOS tab screens: scroll views
keep automatic content insets (`useTabBarInset` = 0), map overlays use `NativeTabInsetProbe` · per-source code reads
`t.sync.stores[source]` and per-source settings, never a hard-coded store.
iOS extras (step 29b): an app extension or library that needs an App Group can't run on a free Apple ID (check the
library's storage before adopting it) · a Live Activity carries words/numbers only and its attributes file stays equal in
module + target (test); a changed attributes shape bumps the app version, and Kotlin/Swift edits get a compile check (`gradlew :<module>:compileDebugKotlin` on a prebuilt `android/`; iOS only via `ios-unsigned`) · anything written to a health store is the player's own recording only, and imports skip Qabza's
own bundle id, so nothing loops · Windows can't prebuild iOS: the `ios-unsigned` run is the build check.
A `PressableScale` in a row shrinks through `layoutStyle` (flex in `style` never reaches the row): screenshot docks and
button rows in their longest state (recording, large text) · a `ShapeSource` with `onPress` swallows map taps, so it
listens only when its screen passes a handler.
A control that swaps the screen while the finger is still down (hold to finish) is a gesture-handler gesture, never a
Pressable (a Pressable removed under a finger swallows the next tap: test one tap right after on the emulator); a local
`GestureHandlerRootView` gets a style (its default `flex: 1` collapses where buttons stack at large text).
Per-frame map animation (the gliding dot) updates only a tiny source, never a whole trail every frame, jumps through
big catch-up batches, idles when paused, and has a reduced-motion path (jump).
Background runners started per session (upload queue, watch sync) stop writing after sign out (a generation check),
so nothing lands in the next player's local data · a native health library stays behind its one wrapper file (ESLint).
Cloud + third parties (step 27): a new SDK that sends data sits behind one file (ESLint) and is listed in game-design
§5 "Third parties" · crash reports only via `lib/telemetry.ts` (scrubbed; new fields reviewed) · a new public env name
goes in `.env.example`, `env.ts` and `scripts/eas_env_sync.py` · `app.config.ts` still loads for the EAS CLI (`cd
apps/mobile && npx eas-cli@latest config --profile preview --platform android`) · cloud changes: `db push --remote
--dry-run` first, never `config push` the dev `config.jsonc` (minimal config in a scratch folder), read-only queries
with `--read-only` · an EAS run can delete `package-lock.json` or regenerate typed routes: check `git status`.
A player-noticeable change adds plain-word lines to the running version's notes (`en.ts` `appVersion.notes`); a new
`version` adds its `releases.ts` entry (releases.test) and ships only as new builds (new runtime), never as an update.
Offline (step 36): connection state only from `lib/network.ts`; a failed server load shows `LoadProblem` (never a
lone spinner); only the player's own data goes in `lib/ownCache.ts` (user-tagged, Zod-parsed, cleared on sign out and
account deletion), never other players' · a phone copy never covers a newer server answer (answered ref) and is
replaced, not merged, so deleted rows go · a new background runner also retries on `onReconnect` and unsubscribes on stop.
Auth-gated UI: navigation follows `useAuth().status` guards (no manual redirects after sign-in/out) · errors shown
via `features/auth/errors.ts`, never raw `error.message` · sign-out still works offline · consent boxes start unticked.

i18n (step 18; English only since 2026-12-10): every player-facing word comes from `src/i18n/strings/en.ts`; any edit
to the archived Urdu strings (`apps/mobile/archive/urdu`) is 🟡 · helpers take `t`, state keeps keys not sentences, Zod
issues go through `issueMessage` · start/end only, text through `AppText`, no directional icons
(`i18n/sourceChecks.test.ts`) · a new route needs one `expo start` to regenerate typed routes.

**Design system** — no hex, `fontSize` or spacing literals outside `src/theme/` (grep the diff) · new colour pairs or
map colours added to `theme/colors.test.ts` · tappables use `PressableScale`/`Button` · motion has a reduced-motion
path and haptics fire once per player action · no `adjustsFontSizeToFit` on card values · screenshots of every
changed screen on the emulator.
Two schemes: no colour/type token read at module scope (only `makeStyles`/`useTheme`; `brand` for pre-router files) ·
colors.test.ts covers dark *and* light, incl. the mine/others CVD distance · screenshots in both (`cmd uimode night yes|no`).
Switch the scheme on the Map after recenter + pan: the camera and layers must stay (basemap swap) · walk changed screens at
`adb shell settings put system font_scale 2.0`: icons via `components/ui/Icon`, tile rows via `useScaledBasis`, nothing
breaks mid-word or hides under the compass · magenta only for primary actions and "yours" (chips are marigold).

**F. Docs & git** — CLAUDE.md rule 1 table followed (map, quick start, overview, practices, game design, work log)
with Last Updated dates · commit only the step's files · attribution lines.

**G. PR description** — what and why, how it was tested (gates + device), screenshots for UI, follow-ups.

Don't flag: style Prettier handles, pre-existing issues (list them separately), taste without a rule behind it.

## 5. Report

```
## Self-review: <branch> vs <base>  (<N> files, +A/−D)
### Gates          typecheck ✅ · test ✅ · lint ✅ · format ✅ · db – · app –
### Findings       🔴/🟡/🔵 file:line — problem → failure → fix
### Requirements   met / missing / not verified
### Privacy        what location data the change touches and who can read it
### Docs           in sync / missing updates
### Pre-existing   (not caused by this branch)
### Not verified   what couldn't be checked and why
```

## 6. Keep this checklist current

If the review (or later PR feedback) taught something a future review should check, add one line to the right
section of step 4 and a dated line to the changelog. Remove lines that turned out wrong.

## Changelog

- 2026-12-12: Native modules never fail silently; report a status JS logs (Phase B fix B10).
- 2026-12-12: Phone trail views use the server's jitter radius, not a flat step (S22 drag at rest).
- 2026-12-13: Offline: one connection module, LoadProblem, own-data cache rules, reconnect retries (step 36).
- 2026-12-13: Release notes per version and a version bump = new builds (Phase B fix B9).
- 2026-12-12: Screen swaps under a held finger need a gesture-handler gesture; local root view style (Phase B fix B8).
- 2026-12-12: Per-frame map animation: tiny sources only, jump through catch-ups, idle when paused (Phase B fix B7).
- 2026-12-12: iPhone builds on EAS: entitlement stripping lives in two build files (step 57).
- 2026-12-12: Settings beside the push types stay out of anyOn/turnedOn and keep old RPCs working (quiet hours opt-in).
- 2026-12-11: Launch and push-tap bugs need a release APK and all three app states (Phase B leftovers).
- 2026-12-11: System switches report late after their dialog (Phase B device check, third session).
- 2026-12-11: Loop squares by share, loop alert by touch, capped per-cell lists (Phase B device check).
- 2026-12-11: Voice directions: speech binding, ducking, sink-fed guide, no rejoin directions (step 50).
- 2026-12-10: Sensor evidence that drops fixes: a silent sensor is unknown, two signals agree (step 48); i18n is English only.

- 2026-12-10: anon-callable RPCs and deliberate retry/permanent classing of new upload error codes (step 56).
- 2026-12-10: Live re-words of the Android notice, Live Activity attribute shape changes, native compile checks (step 49).
- 2026-12-10: Speed limits move server + phone together; a new activity type's enum, config row and SQLite copy (step 47).
- 2026-12-10: New fix-drop rules: dropped tally, phone mirror fed fix by fix, same answer across gaps (Phase A review).
- 2026-12-10: Estimator fed fix by fix + flush at pause; Realtime watchers recover after a dropped connection (Phase A device check).
- 2026-12-10: Land fence: phone grid must equal the server's by key; fence cost checks (step 44).
- 2026-12-10: Push UX + iPhone local fallback without APNs (step 53).
- 2026-12-10: Permission questions asked once (flag on any answer), quiet line after (step 46).
- 2026-12-10: Territory shapes: owners shaped together per tile, overlap + seed cost measured (step 43).
- 2026-12-09: Live estimate with loops: one estimator per runtime, silent catch-up, cost bounded by footprint (step 42).
- 2026-12-09: Narrow corridor: on-loop distance separate from the half-width, grid-row fixtures (step 54).
- 2026-12-09: Capture area = `capture_area` (no strip outside loops), shared with projection; drifting laps (step 41).
- 2026-12-09: Jitter + minimum distance in clean_trail, fixtures ≥ 50 m, worst-case timing of per-fix SQL (26b-4 item 10).
- 2026-12-09: Android recording notice: channel importance is fixed at creation, public lock-screen text, permission before Start (step 52).
- 2026-12-09: Pause/gap joins: what may and may not be bridged, phone mirror of the rule (step 40).
- 2026-12-09: Long-lived `marketing` and `graphify` branches.
- 2026-12-07: Cron cost on the Free instance: run frequency, idle passes write nothing (cloud Disk IO budget ran out).
- 2026-12-03: PressableScale layoutStyle for row shrink, ShapeSource onPress swallowing map taps (step 26b-3).
- 2026-12-03: iOS extras: App Groups vs free Apple ID, Live Activity content + twin attributes, Health write loop (step 29b).
- 2026-12-03: iOS entitlements via introspect, iOS tab insets, per-source sync code (step 29).
- 2026-12-03: Feed privacy shape, cascade test for every player table, telling local-data pgTAP failures from bugs (R3).
- 2026-12-02: Notifications: server-written rows, opt-in pushes without location, scoped pg_net tests, restored claims (step 28).
- 2026-12-02: Cloud + third parties: one file per SDK, game-design §5 list, EAS config read, minimal cloud config pushes (step 27).
- 2026-12-02: Refetch on focus via useIsFocused, not setState in a focus effect (step 26b-1).
- 2026-12-02: Imports: null accuracies earn nothing unless replaced; server-side trust + overlap checks; runners stop at sign out (step 26).
- 2026-12-02: Seasons: one gained_cells source, finalize_contests the only results writer, new private tables in the cascade test, skins under outlines (step 25).
- 2026-12-02: Social: definer boards return names/areas only, code-only discovery, cascade both ways, widened-read tests updated, no stale filter rows (step 24).
- 2026-12-02: Storage files removed before account deletion; private player tables in the cascade test; no private table grants (step 23).
- 2026-12-02: Current position sent to a routing service is documented; typed routes list `/routes/index` locally (step 22).
- 2026-12-02: Routes: zones cut planned routes and projections; definer projections return areas only; pgTAP compares only its own cells (pg_cron) (step 21).
- 2026-12-02: Old pgTAP signature strings after an RPC drop + create; filtered lists reset; bulk actions send visible ids (step 20).
- 2026-12-02: Motion hints: iOS CoreMotion is change-only (repeat readings like Android's polling); pgTAP joins qualify columns a new activities column can shadow; restored DBs need `migration up` (step 19).
- 2026-12-01: i18n/RTL checks: strings modules, start/end, sourceChecks test, typed-route regen (step 18).
- 2026-12-01: Config plugins checked via introspect modResults; __pycache__ ignored (step 17).
- 2026-12-01: Basemap swap keeps the camera, 2× font-scale walk, magenta reserved (R2).
- 2026-12-01: Dark + light checks: tokens via makeStyles/useTheme, both schemes tested and screenshotted (R1).
- 2026-12-01: Design-system checks: tokens only, contrast test rows, reduced motion, no shrink-to-fit (step 16).
- 2026-12-01: Anti-cheat checks: flag + drop together, flags at insert, no flag for lone spikes (step 15).
- 2026-12-01: Privacy checks: zone stripping for new trail data, raw-trail retention, edge tolerance (step 14).
- 2026-12-01: History checks: invoker my_* RPCs, unique Realtime topics, focus refresh keeps pages, seed_history (step 13).
- 2026-12-01: Territory checks: tile rebuild + margin locks, bounded RPC, seed cleanup, onCameraChanged (step 12).
- 2026-12-01: Contest checks: newer-claim rule, locked reads, stable re-run outcomes (step 11).
- 2026-12-01: Worker checks: ended_at order + defer, tests scoped against live cron commits, cascade test (step 10).
- 2026-12-01: Loop checks: per-piece loops, corridor ∪ loops into one cell set, edge bias in area tests (step 9).
- 2026-12-01: Capture checks: grid via area_cells, claim-then-classify under concurrency (step 8).
- 2026-12-01: Upload checks: RPC-only writes, retry vs permanent errors, airplane-mode emulator check, integration tests (step 7).
- 2026-12-01: Lint once without the generated expo-env.d.ts, like CI (step 6).
- 2026-12-01: Recorder checks: engine isolation, interrupted-activity lifecycle, screen-off GPX playback (step 6).
- 2026-12-01: Map checks: SDK only behind QabzaMap, wait for map load, clean prebuild after a new plugin (step 5).
- 2026-11-30: Account-deletion cascade + definer rules, auth-gated UI checks (step 4).
- 2026-11-30: Supabase checks: trigger-role grants tested via has_*_privilege, generated types in sync (step 3).
- 2026-11-30: App checks: expo config loads, env names in src/lib/env.ts, generated files ignored by all tools (step 2).
- 2026-11-30: Branch names follow build-plan `step-<N>-<slug>`; lockfile must match package.json (step 1).
- 2026-11-30: Rewritten for Qabza (capture/geometry and location-privacy sections) from the earlier MacroFix checklist.
