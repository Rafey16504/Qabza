# Coding Practices

Follow these for all code in this repo. When a new convention is agreed on, add it here.
Paths below describe the planned layout (`.claude/ARCHITECTURE_MAP.md`); adjust them when scaffolding settles it.

---

## Structure & Folders

- **Organize by feature first.** Code for a feature (components, hooks, API calls, schemas, types) lives together
  in `apps/mobile/src/features/<feature>/`. Shared code moves up only once a second feature needs it.
- **Keep the `src/app/` routes thin.** Expo Router screens compose feature components and fetch data. They don't
  hold business logic.
- **Keep server code out of the app.** Secrets and server routes live in `apps/server/` or the database. Anything in
  the app bundle is public, including `EXPO_PUBLIC_*` env vars; never put secrets there (a Mapbox *public* token is
  fine, a secret token is not).
- **Shared schemas live in `packages/shared/`.** Zod schemas or types used by both app and server. No secrets, no
  Node-only code.
- **One component per file.** The filename matches the export (`TerritoryLayer.tsx` → `TerritoryLayer`).
- Naming: components `PascalCase.tsx`; hooks `useThing.ts`; other modules `camelCase.ts`; folders `kebab-case`.
- Absolute imports through the `@/` alias (`@/*` → `apps/mobile/src/*`). Avoid `../../../` chains.
- **Maps go through `QabzaMap`** (`features/map/QabzaMap.tsx`), the only file allowed to import the map SDK (ESLint
  `no-restricted-imports`). Its props use plain types (`LatLng`, `Basemap`); add new map features as wrapper props.
- Native config we own is a typed config plugin in `apps/mobile/plugins/` (one per file), applied by wrapping the
  config in `app.config.ts`; never hand-edit the generated `android/`. Check its output with
  `npx expo config --type introspect`.
- Install Expo packages with `npx expo install`. Native modules Expo Go lacks (maps, background location) mean the
  app runs as a dev build; keep that the documented default.

- **Script repeated chores.** A mechanical task done a second time becomes a Python script in `scripts/`
  (conventions in CLAUDE.md rule 5).

## Reusing Components & Code

- **Search before building.** Check `src/components/ui/`, `src/features/*`, `src/lib/` and `packages/shared/` first.
- **Extract on the second use.** No speculative abstractions before that.
- Generic, style-only building blocks go in `src/components/ui/`, free of feature details.
- **Style from the theme** (`@/theme`, docs/DESIGN.md): colours, spacing, radius, type and motion are tokens; text is
  `<AppText variant>`; tappables are `PressableScale` (or `Button`). No hex, `fontSize` or spacing literals outside
  `src/theme/`. The app is dark + light (system setting): read colours and type through `useTheme()` or
  `const useStyles = makeStyles(({ colors }) => StyleSheet.create(...))`, never at module scope. A new colour pair or
  map colour gets a row in `theme/colors.test.ts` (both schemes). Files that load before the router (recorder
  engine, app.config.ts) import `brand` from `@/theme/colors`, not the barrel.
- **Every user-facing string lives in `src/i18n/strings/en.ts`** (Urdu in `ur.ts`, typed against it, so a missing key
  fails the typecheck; Urdu is paused, so only `offeredLanguages` = English can be picked, and the strings stay). Components read `const t = useStrings()`; plain helpers take `t` (or `t.units`) as a parameter;
  modules that load before the router use `currentStrings()` from `@/i18n/language`. Sentences with values are
  functions; numbers arrive formatted (Western digits in both languages). Zod schemas carry no messages: forms turn an
  issue into words with `issueMessage(field, issue, t)`. Errors keep a key, not a sentence, in state.
  `i18n/sourceChecks.test.ts` fails on hard-coded UI text, physical left/right styles, raw `Text`/`TextInput` and
  directional icons. Layout is RTL-safe: `start`/`end` only (QabzaMap's ornaments are the one exception).
- Headings (`display`/`title`/`heading`) render in capitals; a heading-sized unit sets `textTransform: 'none'`. Labels
  over numbers and sections are `overline`. Icons go through `components/ui/Icon`, never `SymbolView` directly (its
  Android glyph grows with the font scale and clipped). Selected chips are marigold (`secondary`, edge
  `secondaryText`); magenta stays for primary actions and "yours". Tile rows use `useScaledBasis` so large text stacks.
- Navigate from a styled `Pressable` with `router.push`, not `<Link asChild>`: the Link slot drops a function `style`
  (card background, 44pt min size). A push into another tab's stack (summary → activity, notification taps) passes
  `{ withAnchor: true }` and that stack's layout sets `unstable_settings = { anchor: 'index' }`, so the screen gets a back
  button. Scroll views holding a text field set `keyboardShouldPersistTaps="handled"` (else the first tap only closes the
  keyboard).
- **Navigation (R3)**: tabs are listed once in `features/navigation/tabItems.ts`. Tab screens pad their scroll content with
  `useTabBarInset()` (Android's floating bar overlays content; 0 on iOS, where the tab's scroll view gets automatic
  insets: keep `contentInsetAdjustmentBehavior="automatic"`). Views floating over a tab's map use
  `NativeTabInsetProbe` on iOS for the system bar's height. Main screens start with a `TopBar` and hide the stack
  header; screens over a full-screen map use `TopBar` + `MapPanel` (status in a `StatusChip`, map controls as
  `RoundButton`s) and pad the map camera by both. Back on those screens is `BackButton`, the one place a directional
  arrow is allowed.
- A `PressableScale` in a row takes its flex / shrink in `layoutStyle` (the Pressable the parent lays out); `style` is
  the inner surface, so a shrink there never stops a long label from pushing the button off screen.
- Shape reusable components with props and composition (`children`, slots), not piles of boolean flags.
- Define each type and Zod schema once and import it everywhere.

## Refactoring

- Small steps that keep the app working. Don't mix a refactor with a feature change when you can avoid it.
- Split a component past ~200 lines or a function past ~40 lines / 3 nesting levels, or one doing more than one job.
- Delete dead code, unused imports and commented-out blocks.
- When you move or rename files, update every import and `.claude/ARCHITECTURE_MAP.md`.

## Code Quality

- TypeScript `strict`. No `any`; use `unknown` and narrow it.
- Validate every external input (forms, API bodies, uploaded trails) with Zod at the boundary.
- Keep Supabase calls in plain functions that take the client as a parameter, so integration tests can run them
  against the local stack.
- Handle errors explicitly: a useful message for the user, details logged on the server. Never swallow errors.
- Comments explain *why*, not *what*. Keep them rare.

## Geometry & Capture (from `docs/game-design.md`)

- **The server decides what's captured.** The app uploads the recorded trail; capture, loops, areas and ownership
  are computed in Postgres/PostGIS (or the server). Never trust an area, polygon or ownership sent by the client.
- Store coordinates as PostGIS `geography` (SRID 4326, lng/lat order) and measure in metres through `geography`
  (`ST_Buffer`, `ST_Area`, `ST_DWithin`); never buffer or measure raw degrees.
- Make every polygon valid before use (`ST_MakeValid`); self-intersecting loops and GPS drift are normal input.
- Capture tuning values (corridor width, loop-closure distance, minimum loop area, accuracy cutoff, max speed) live
  in one config place with their units in the name (`corridorHalfWidthM`), never as scattered literals.
- **Bad GPS earns less, never more.** Drop points over the accuracy cutoff and segments with impossible speed or
  jumps; never widen the corridor to cover uncertainty.
- Ownership changes go through one function per rule (capture, contest) and are idempotent: re-processing the same
  activity gives the same result.
- Spatial queries need GiST indexes on geometry columns; check plans with `EXPLAIN ANALYZE` as `authenticated`
  (not `postgres`, which bypasses RLS).
- **Recording goes through `RecorderEngine`** (`features/activity/engine/`); only `expoLocationEngine.ts` touches
  expo-location's background task. Each fix is written to SQLite before anything else reads it; the screen reads
  SQLite, never the engine. Local trails are deleted on sign out / account deletion (`discardLocalActivities`).
- **Trails reach the server only through `public.upload_activity`** (clients have no insert grant on `activities`),
  queued in SQLite by `uploadQueue.ts`: idempotent per local activity id, backoff on failure, points deleted once
  the server confirms. Postgres validation errors (`22023`, `22P02`, …) are permanent; everything else retries.
  Log error codes only, never payloads.
- **The grid is 10 m squares in EPSG:6933** (`private.grid_srid()` / `grid_cell_size_m()`), keyed by integer
  `(cx, cy)`; a cell is covered when its centre is inside the area. Turn any area into cells with
  `private.area_cells`, and change ownership only through `private.capture_activity` (one cell set per activity, its area
  from `private.capture_area`: loops without an outer strip + the corridor (5.5 m half-width) of trail farther than
  half the loop closing distance from any loop, tail ends linked to the loop; zones cut after), which applies one function per contest rule: `claim_unclaimed_cells`, `keep_own_cells`, `contest_cells`.
  A pause or gap joins only through `private.clean_trail` (resumed within `pause_join_distance_m`, nothing dropped as
  cheating between; upload records dropped runs in `activities.trail_cuts_ms`); the phone mirrors it in `trailJoin.ts`.
  After joins, `clean_trail` drops standing jitter (`private.jitter_kept`) and returns nothing under
  `min_capture_distance_m`; `claimEstimate.ts` mirrors both (`recorderConfig.jitter*RadiusM`, `minClaimDistanceM`).
  A cell's claim is `(captured_at, activity_id)` and the newer claim always wins (`private.claim_is_newer`), so results
  don't depend on processing order; re-runs keep an activity's recorded outcomes.
- **Capture runs only in the worker** (`private.run_capture_worker`, pg_cron): uploads enqueue a `private.capture_jobs`
  row by trigger; jobs run in `ended_at` order, defer (never wait) while an earlier nearby job is queued or a region lock
  is held, and own `activities.status`. Results reach the app only through `public.capture_results` (owner-read,
  Realtime). Re-run an activity with `private.requeue_capture(id)`; no cap on loop size or capture time.
- **Territory shapes are derived, never edited**: `private.territories` (per 1 km tile + owner) is rebuilt from cells only
  by `private.rebuild_territory_tiles`, which `capture_activity` calls for every tile within `margin_m` of a changed cell
  (all owners there, so losers shrink too). Tiles must nest in the worker's lock regions. Clients read shapes only through
  `public.territories_in_view` (shapes, name, total area; bounded viewport and owner count).
- **Map viewport changes come from `onCameraChanged` + a settle timer**, not `onMapIdle` (the pulsing puck keeps the map
  from ever going idle). Mine (magenta, solid) vs others (turquoise, dashed) differ by outline pattern too, never colour alone.
  The basemap is our `qabzaNightStyle` / `qabzaDayStyle` (`qabzaMapStyle.ts`, style JSON in the repo, picked by
  scheme); app layers go under `firstLabelLayerId`. A `ShapeSource` with `onPress` swallows taps on its shapes (the
  map's `onPress` never fires), so a source listens only when its screen passes a handler for it.
- **The player's own history reads through invoker RPCs** (`public.my_activities` keyset-paged, `my_activity`,
  `my_stats`): RLS decides the rows, the stored simplified `route` goes out as GeoJSON (no fix times; null when zones hid
  it all), area held = own cells × cell area. Times shown are the stored `moving_s` (each segment's first to last fix),
  never wall-clock including pauses. History never reads the raw `trail` (it is deleted after 30 days).
- **Anti-cheat drops and flags, never silently punishes**: the phone sends each fix's OS `mocked` flag and
  `insert_activity` drops mocked fixes (splitting the trail there); `private.trail_motion` (vehicle speed, impossible
  acceleration, tuned in `capture_config`) runs in `prepare_activity` (flags, from the full trail) and in `clean_trail`
  (drops). Reasons live in `activities.flags` (copied to `capture_results.flags`) and every flag has a player-facing
  sentence in `features/activity/activityFlags.ts`. A new check adds an `activity_flag` value and its sentence.
- **Motion hints are hints** (`motionHints.ts`): the phone's motion samples (`modules/qabza-motion`) stay on the phone;
  only a per-segment `foot | cycling | vehicle` goes with the upload. Only a confident (`motionMinConfidence`), sustained
  (`motionMinVehicleSpanMs`) vehicle stretch becomes its own segment, which the server drops and flags `phone_vehicle`.
  No permission or no module = no hints, never a failed recording.
- **Activities stay write-protected**: clients have no update grant on `activities`; a player edit is a validated
  owner-only RPC (`rename_activity`, `dismiss_inbox`: definer in `private`, acting on `auth.uid()` rows only). The inbox
  reason comes from the server (`private.inbox_reason`, enum `public.inbox_reason`); each value has a sentence in
  `t.inbox.reasons` (flagged rows show their flag sentences). "Earned" = new + taken + own cells kept. Dismiss sends the
  ids on screen, never "all" blindly. Filters on `my_activities` are optional args; keyset paging stays the cursor.
- **Recording notice (Android, step 52)**: expo-location's foreground-service notification is re-posted (same id) by
  `modules/qabza-recording-notice` through `engine/recordingNotice.ts` only, from `expoLocationEngine` start / stop (and
  `recoverActivity` when the engine is found running): channel `qabza-recording`, default importance, no sound or
  vibration, public on the lock screen (so never a place in it), tap → `qabza://record`. The notification permission is
  asked once in the start flow (`startSteps.ts`: background → notifications → motion → countdown, `qabza.notificationsAsked`);
  a no never blocks recording. Step 49 updates this notice, step 42 reuses the permission.
- **Recording UI**: Finish is hold-to-finish (`HoldToFinish`) → the save screen (`phase: 'reviewing'`, paused) → Save or
  Resume; nothing uploads before Save. The live big number is the local claim estimate (`claimEstimate.ts`), always
  labelled and spoken as an estimate.
- **Planned routes** (`features/routes`, `public.routes`): owner-only, written only through `save_route` /
  `rename_route` (definer in `private`, `auth.uid()` rows), deleted by RLS; `prepare_route` cuts zones at insert and a
  `privacy_zones` trigger cuts saved routes. Corridor + loop maths live once in `private.line_corridor` / `line_loops` /
  `capture_area` (capture and `project_route_capture` both call them; the projection applies the 50 m minimum too). Snapping goes through `RoutingProvider` (`routing.ts`); only
  `mapboxDirections.ts` calls the Directions API. The followed route lives on the phone (`qabza.followRoute`) and is
  cleared on sign out. Auto-built loops (`autoLoop.ts`, pure, injected `path` / `project`) route a few candidates through
  `RoutingProvider.path` (tuning in `autoLoopConfig`) and score only those with `project_route_capture`: never dozens.
- **Progress is derived, never stored per player** (except the area-held peak, `private.area_held_bests`, kept by a
  `capture_results` trigger): XP, levels, streaks, bests and challenges are computed by `private.my_progress` from
  activities + capture results, tuned in `private.progress_config`; flagged or failed activities earn no XP and no
  bests. Rivals come only from `private.activity_captures.from_owner_id` (set for `taken` cells) and go out as names +
  area, never cells, places or times. The app shows server numbers (`streak_bonus_pct` too), never recomputes them.
- **Social** (`features/social`, migration 16): friendships are written only by `request_friend` / `accept_friend`
  (definer in `private`, `auth.uid()` rows) and deleted by RLS; players are found only by invite code, never by name.
  Leaderboards come only from `public.leaderboard` / `leaderboard_regions` (definer behind invoker): names, picture
  paths and areas, never ids, cells, places of activity or times. Boards: `week` / `season` (land gained, finished +
  unflagged, since Monday / the 1st in `social_config.week_time_zone`) and `held` (`private.held_cells`). Places are cell boxes in
  `private.regions` (names in both languages come from the server). Other players' pictures go through one batched
  `avatarUrls` call per list.
- **Feed** (`features/social`, migration 20): read only through `public.feed` (definer in `private` behind invoker):
  finished, unflagged activities of the caller + friends, and under `everyone` players whose `feed_settings.public` is
  on (written only by `set_feed_public`, off until they choose). A row carries name, picture path, type, activity name,
  day, distance, moving time and land claimed only: never a route, place, cell, exact time, note or id (`entry_key` is
  a hash). Offset paging capped by `private.feed_config` (`max_offset`, a time cursor would leak times); search matches
  names only within rows the caller may already see, so it never finds new players.
- **Seasons, competitions, badges, skins** (`features/seasons`, migration 17): non-cash only. Every board of "land
  gained" reads `private.gained_cells(from, to, box)` (week / season / competitions / results); `board_cells` picks the
  board. Finished seasons and city weeks are written once by `private.finalize_contests` (cron, after `results_grace`)
  into `season_results` / `competition_results`; nothing else writes them. Badges are derived by `private.my_badges`
  (milestones) + those results; each badge id has a name and a `badgeHow` in the strings and a `badgeMeasure`. Skins
  are written only by `set_territory_skin` (refuses locked ones); a new skin = a `private.skins` row, a pattern in
  `scripts/skin_patterns.py`, `skinIds` + `skinTiles`, and a name. Patterns draw under the territory outlines.
- **Watch imports** (`features/sync`, migrations 18, 22–23): only `healthConnect.ts` imports `react-native-health-connect`
  and only `healthKit.ts` imports `@kingstinct/react-native-healthkit` (ESLint); everything else uses `workoutSource`
  (`workoutSync.ts`: this phone's store) and per-source settings / strings (`t.sync.stores[source]`). HealthKit is
  read-only (no write string, no background delivery); Apple Watch sources map to `com.apple.health` (`healthKitAppId`). Imports upload through
  `upload_activity` with `source` + `source_app`; the server refuses apps off `private.trusted_import_apps` (22023) and
  overlaps with the player's activities (23P01). Never read a source the player hasn't turned on (`qabza.workoutSync`),
  only workouts that start after `enabledAtMs`. The phone's `workout_imports` log holds times and app ids, never
  routes; skipped workouts show in the inbox with a `t.sync.skipReasons` sentence. A new skip reason adds a sentence.
  Health Connect's privacy-policy link opens `/legal/privacy` (`modules/qabza-health-intent` rewrites its intents).
  The manifest declares `READ_EXERCISE_ROUTES` + `READ_EXERCISE_ROUTE` (never requested up front): without them Health
  Connect refuses every per-workout route prompt unseen. Paged reads stop on a missing, empty or null `pageToken`.
- **Apple Health write** (step 29b, iOS, opt-in): only finished Qabza recordings, written once at Save
  (`healthExport.ts`, points read before the save so the upload can't delete them) through `healthKitWriter`;
  `canWriteToHealth` refuses anything but `origin: 'recorder'` and imports skip Qabza's own bundle id (`isQabzaWorkout`),
  so nothing loops. A failed write is logged, never fails the save.
- **Live Activity** (step 29b, iOS): the SwiftUI widget lives in `targets/live-activity` (added at prebuild by
  `@bacons/apple-targets`, no entitlements, no App Group: a free Apple ID can sign it); only `features/activity/liveActivity.ts`
  calls `modules/qabza-live-activity`, driven by `useLiveActivity` in ActivityProvider. `QabzaRecordingAttributes.swift`
  exists twice (module + target) and a test keeps them equal. Content is formatted words and numbers only (never a
  place), the estimate always labelled; the clock counts natively (`timerStart`), other updates ≥ `liveActivityMinUpdateMs`
  apart. Strings come from `en.ts` through the attributes; Swift holds no UI text.
- **Notifications** (`features/notifications`, migration 19): rows in `public.notifications` are written only by the server
  (capture trigger, `check_progress`), read through `my_notifications` (definer: the taker's name, never their activity,
  cells or places), marked read with the ids on screen. Pushes are opt-in per type (`notification_settings`, written by
  `set_notification_settings`); the app asks the system only after the player turns a type on. Only `pushClient.ts`
  imports expo-notifications (ESLint). Push text is built in SQL (`due_pushes`), English, never with a location; data
  carries the kind and, for capture ready, the player's own activity id. Batching, quiet hours and retention live in
  `private.notification_config`. Sign out calls `forgetPushToken` first; a new kind adds an enum value, a row text, a
  push text and a target in `pushData.ts`.
- **iOS entitlements**: only what a feature needs. Expo adds Sign in with Apple whenever expo-apple-authentication is
  installed, so `plugins/withoutAppleSignIn.ts` removes it unless `EXPO_PUBLIC_APPLE_SIGN_IN=on`; the `ios-unsigned`
  workflow also strips push (and HealthKit on request) for free Apple ID / xtool installs. Every purpose string says why.
- **Sign-in providers** (step 27): Google and Apple go through `signInWithIdToken` in `features/auth/api.ts`; only
  `googleAuth.ts` / `appleAuth.ts` import their SDKs (ESLint). Apple uses a SHA-256 nonce; Google can't (Skip nonce
  check on the provider). Each button shows only when its env is set (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`,
  `EXPO_PUBLIC_APPLE_SIGN_IN=on`, iOS); every provider lands in the same onboarding (display name) via SessionGate. An
  iOS build without `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (xtool installs) signs in to Google through Supabase's page in the
  auth sheet (`googleBrowserAuth.ts`, PKCE, redirect `qabza://auth-callback`, which must be in Supabase's Redirect URLs).
- **Crash reports** go only through `lib/telemetry.ts` (Sentry, ESLint-enforced): off in dev and without a DSN; no PII,
  screenshots, view trees, console breadcrumbs, request bodies or traces; every event and breadcrumb passes
  `telemetryScrub.ts` (coordinates, fractional numbers, URL queries). `logCode` adds a code-only breadcrumb. New data
  sent to Sentry needs the same review.
- **The profile picture** is `avatars/<uid>/avatar.jpg` (private bucket, JPEG ≤ 512 KB, Storage RLS on that exact
  path), resized to 512 px on the phone (`pickAvatar`). Storage files don't cascade: `deleteAccount` removes it
  through the Storage API before `delete_account`, and stops if that fails.
- Each Realtime watcher gets its own channel topic (supabase-js reuses a subscribed channel for the same topic and
  throws on new callbacks).
- Test capture logic with fixed GPX/coordinate fixtures (straight line, closed loop, figure-eight, drift, teleport,
  two players on opposite sides of a building).

## Data, Privacy & Security

- Access control goes through Supabase **RLS**. Never trust user IDs sent by the client.
- **Database changes** go in a new migration (`npx supabase migration new <name>`); never edit a merged one. Every
  table: RLS on, policies `to authenticated` with `(select auth.uid())` ownership checks (update needs `using` +
  `with check`), explicit column grants that keep ids, owners and timestamps out of client control; `anon` gets
  nothing. Helper/trigger functions go in an unexposed `private` schema, `security invoker` unless there's a stated
  reason. Each new table gets pgTAP tests in `supabase/tests/database/`.
- **Every player table cascades on account deletion** (`references auth.users`/`profiles` `on delete cascade`), so
  `public.delete_account()` removes everything. A `security definer` helper (only with a written reason) takes no
  user id: it acts on `auth.uid()` only, sits in `private`, and is reached through a thin `security invoker` public RPC.
- **Auth flow**: `SessionGate`'s `Stack.Protected` guards follow `useAuth().status`; screens never navigate after
  sign-in/out themselves. Show Supabase errors through a code→message map (`features/auth/errors.ts`), never raw
  `error.message`.
- **Location is sensitive.** Raw trails and their timestamps are readable only by their owner. Other players see
  territory shapes only. Privacy zones are applied server-side: fixes inside them are stripped by the
  `prepare_activity` insert trigger (`private.strip_zones`), capture subtracts them (`private.without_zones`), and a new
  zone cleans up stored data (`private.apply_privacy_zone`). Anything new derived from a trail must respect them too.
- **Raw trails are temporary**: `activities.trail`/`accuracies_m` are nulled by `private.expire_raw_trails` (cron) 30
  days after the activity (`private.privacy_config`). Store anything that must outlive them on `activities`.
- Record location only while an activity is running, with a visible indicator; stop background tracking when it ends.
- Never log raw coordinates or trail payloads in server logs or analytics.
- **Collect only what a feature needs.** Every new column or field needs a reason; keep a retention limit on trails.
- **Consent is explicit.** Checkboxes are never pre-checked; marketing opt-in is separate from the terms.
- **No third-party SDKs without review.** Note what data it sends (especially location) and where before adding it.
- **Only licensed assets.** Fonts, icons, images and map styles need a licence that allows commercial use; keep the
  map provider's required attribution visible.
- **Builds never call `*.supabase.co` directly** (Jazz blocks it): `EXPO_PUBLIC_SUPABASE_URL` is the Cloudflare Worker
  (`cloudflare/api-proxy/`). Every Supabase request has a timeout (`lib/fetchWithTimeout.ts`, 30 s).
- Secrets only in `.env` (gitignored). Never hardcode or print them. App env lives in `apps/mobile/.env` and is read
  only through `@/lib/env` (Zod-validated; add each new `EXPO_PUBLIC_*` name there by its literal name).
- Device-only preferences live in AsyncStorage under a `qabza.*` key, parsed with Zod with defaults, through
  `lib/preferences.ts` (`readPreference` / `writePreference`): `qabza.language`, `qabza.tourSeen`,
  `qabza.recordOptions`, `qabza.followRoute`, `qabza.workoutSync` (+ `saveToHealth`), `qabza.pushToken`,
  `qabza.motionAsked`, `qabza.notificationsAsked`.
- Server data loaded on focus goes through `lib/useRemote` (newest answer only, null while a new `load` runs).

## Accessibility (WCAG 2.1 AA)

- Correct `accessibilityRole`s and a logical reading order. Meaningful images get labels.
- Every input has a visible label; icon-only buttons get an `accessibilityLabel`; errors are announced, not
  colour-only. Territory colours must not be the only way to tell owners apart.
- Touch targets ≥ 44×44pt (bigger for controls used while moving). Support large text without clipping.
- Contrast ≥ 4.5:1 (3:1 for large text and controls), including over the map.
- Motion respects reduced motion (`useReducedMotion`): drop scale/translate, keep short fades. Haptics: one per
  player action, always with a visual. No `adjustsFontSizeToFit` on card values (it clips them on Android).

## Safe & Honest Play

- Never reward risky behaviour: no incentives to enter private property or roads, and reject vehicle-speed trips.
- Don't encourage looking at the phone while moving; feedback during an activity uses sound, haptics or glanceable UI.
- **No dark patterns, hidden fees, fake content or made-up player counts.** Deleting the account is as easy as
  signing up.

## Testing

- Add or update tests with each feature: unit tests for logic, pgTAP for RLS and capture SQL, integration tests
  (`*.integration.test.ts`, `npm run test:integration`) against the local stack, e2e for critical flows.
- Run `/self-review` before every push or PR and fix every 🔴 and 🟡 finding.

---

**Last Updated**: 2026-12-09
