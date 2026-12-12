# Feature Rules

Per-feature rules split out of `CODING_PRACTICES.md` (not always loaded). Read the section for a feature before
changing it; add a section when a new feature sets its own rules. `CODING_PRACTICES.md` still applies everywhere.

---

- **The player's own history reads through invoker RPCs** (`public.my_activities` keyset-paged, `my_activity`,
  `my_stats`): RLS decides the rows, the stored simplified `route` goes out as GeoJSON (no fix times; null when zones hid
  it all), area held = own cells × cell area. Times shown are the stored `moving_s` (each segment's first to last fix),
  never wall-clock including pauses. History never reads the raw `trail` (it is deleted after 30 days).
- **Anti-cheat drops and flags, never silently punishes**: the phone sends each fix's OS `mocked` flag and
  `insert_activity` drops mocked fixes (splitting the trail there); `private.trail_motion` (vehicle speed, impossible
  acceleration, tuned in `capture_config`) runs in `prepare_activity` (flags, from the full trail) and in `clean_trail`
  (drops). Reasons live in `activities.flags` (copied to `capture_results.flags`) and every flag has a player-facing
  sentence in `features/activity/activityFlags.ts`. A new check adds an `activity_flag` value and its sentence.
  On-foot types (walk, run, hybrid) share one set of limits (step 47): `max_speed_mps` 12.5 (also clean_trail's
  spike/hop checks and `recorderConfig.maxPlausibleSpeedMps`: move them together), 60 s `vehicle_speed_mps` 8.5 or
  `vehicle_speed_on_foot_mps` 9.5 when `activities.motion_on_foot` (set at upload: a foot hint on every kept segment),
  and `long_vehicle_speed_mps` 7 over `long_vehicle_window_s` 300. Any change keeps `sprint_limits.test.sql` green (60 s
  and 3 min sprints, intervals pass; a slow car is caught). Never tighten speeds to catch slow traffic: that is the
  motion hint's job. A new type copies a `capture_config` row and gets a label, noun, auto-names, icon, route target
  and Health mapping (the typecheck lists every `Record<ActivityType, …>`), plus a local SQLite table copy
  (`activityDb.ts` `tableCopies`) for the `type` check.
- **Motion hints are hints** (`motionHints.ts`): the phone's motion samples (`modules/qabza-motion`) stay on the phone;
  only a per-segment `foot | cycling | vehicle` goes with the upload. Only a confident (`motionMinConfidence`), sustained
  (`motionMinVehicleSpanMs`) vehicle stretch becomes its own segment, which the server drops and flags `phone_vehicle`.
  No permission or no module = no hints, never a failed recording.
- **Steps (step 48)**: counted by the same module and permission (Android `TYPE_STEP_COUNTER` via `StepListener` /
  `StepStore`, readings kept only while recording; iOS `CMPedometer` queried by range) over the running stretches
  (`stepHints.runningStretches`: each segment's first to last fix, so pauses never count). Live on the recorder, save and
  summary (`useLiveSteps`), stored at Save (`activities.steps` locally and on the server; null = not counted, a zero
  count is null too), never for cycling or imports. Cadence becomes hints on the phone only (`cadenceSpans`): a 30 s
  bucket with a step is `foot`; ≥ 2 min step-free at 4–8 m/s where motion didn't say foot, with steps again after it, is `vehicle` (only when the
  activity counted steps at all). Only the total and the segment hints are uploaded; the server stores a count only on
  a phone recording on foot, once, and never above 9 steps/s (`private.set_upload_steps`).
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
  a no never blocks recording; step 42 reuses the permission. Step 49: while recording, `liveReadout.ts` re-words it
  through `updateRecordingNotice` (the Live Activity's content and throttle, `recordingNoticeText`: estimate · distance ·
  pace, time as a chronometer), sent by the open app's tick (`useLiveActivity`) **and by the location task**
  (`feedLiveReadout` in the recorder sink): React and JS timers stop in the background, so nothing that must keep going
  there may depend on an effect or interval. The stats win over the engine's fixed text. Android may hold the service's
  notification back ~10 s: `show` looks for it for 30 s, then every `update` looks again; only a notification that is in
  the shade is ever re-posted, so a swiped-away one stays away. Pausing stops the service, so Android shows no "Paused" notice; a swiped-away app leaves the last stats.
- **Recording UI**: Finish is hold-to-finish (`HoldToFinish`) → the save screen (`phase: 'reviewing'`, paused) → Save,
  Resume or Discard (confirmed; `discardRecording` deletes it from the phone); nothing uploads before Save. Finishing
  under `minClaimDistanceM` (`tooShort.ts`) skips the save screen: "Too short to save", and it is dropped. The hold
  finishes the moment the pill fills (owner, 2026-12-12), and the save screen ignores taps for
  `recorderConfig.saveTapGuardMs` (300 ms) so the lifting finger presses nothing. The activity map and the save screen
  draw a dashed link (`closingLinks.ts`, `QabzaMap` `trailLinks`) where a trail end closed a loop without touching
  itself (within the closing distance, ≥ the revisit gap of trail back, room for a hole in the server's band); display
  only. Pieces resumed within `pauseJoinDistanceM` count as one line for the search (the server joins pauses), but the
  join isn't drawn (a short gap can be a privacy zone's edge). The live big number is the local claim estimate (`claimEstimate.ts`; under `minClaimDistanceM` the hero, notice and Live Activity say "Claiming starts after 50 m" and
  the metres left (`LiveClaim.startsInM`), never a bare 0: corridor +
  loops by the server's rules on the same grid, own privacy zones out, loop search only on a revisit and throttled; fed
  once per runtime by `liveClaim.ts` from the recorder sink and the screen, which flushes a held-back search while
  paused or after a quiet throttle window; the land-fence search keeps retrying for `joinM + half + cell` after the trail
  comes back to the land, since a fence only closes once the end is within the link distance), always
  labelled and spoken as an estimate.
- **Recording permissions are asked once (step 46)**: every one-time question (location on the recorder, background,
  notifications, motion) writes its `qabza.*Asked` flag on either answer (`recordOptions.ts`) and never shows again; the
  system's own state is not enough (Android leaves "While using" askable). After that a short access gives one quiet
  line over Start (`recordingAccess.prestartNotice`, `PrestartNoticeLine`) whose action (and Start's, for location) is
  the system prompt if it can still ask, else Settings (`screenOffAccess.ts`). Screen-off state + path to Settings also
  in Recording options and Account → screen-off guide (`ScreenOffAccessRow`). "While using" still records with the
  screen off (Android foreground service, iOS location indicator); "Always" keeps it going when the OS would stop it.
- **Position while recording**: the recorder passes the trail's last fix (`trailTip`) to `QabzaMap` as `position`; dot
  (drawn by us, top layer) and follow camera use it, never Mapbox's puck, whose own feed eases behind the trail. The puck
  is for every other state (idle, paused). The dot glides (`LiveTrailLayers` + `trailGlide.ts`) along the newly read
  fixes over `mapConfig.followFixAnimationMs` (the follow camera's `linearTo` time and the screen's read interval), and
  the trail's last stretch grows with it (its own small source, so the whole trail is re-sent only as the dot passes a
  fix); a new line, the first fix, more than `glideMaxFixes` at once (back from the background) or reduced
  motion puts it straight on the newest fix. Recorded and uploaded fixes are
  untouched. Trail, tail, zones, plans, waypoints and dot sources stay mounted even when empty: the SDK stacks layers
  in mount order.
- **Recorder at large text**: from font scale 1.3 (`lib/useLargeText`) side-by-side buttons stack; the stats row stays one
  row with its text capped (`LiveStats`: labels 1.1, values 1.15), or words and times break mid-word at 360 pt. The map's
  Routes and Start stack too. When the panel leaves the map too short, the map buttons move beside the compass.
  Stat tiles in a wrapping row use a basis of at least 140 pt (two a row on a 360 pt phone; 100 fitted three and broke
  "DISTANCE") and the whole row from 1.3 (`lib/tileBasis.ts`, activity detail).
- **The phone's Location switch** (`features/map/locationServices.ts`): expo-location silently never asks for fixes when a
  task starts with it off, so Start, Resume and recentre go through `ensureLocationServices` (Android's own dialog, iOS
  Settings; Android reports the switch late, so after "Turn on" it polls up to 5 s) and `recorder.ts` refuses to start
  without it. While recording, the banner says Location is off, and
  coming back on asks for fixes afresh (`restartLocation`).
- **Recording map territory (step 46)**: the recorder draws `territories_in_view` with the Capture tab's look under the
  trail (and any followed route), through `useTerritories` with `territoryConfig.recordPrefetchShare` (fetch grown past
  the view, at least `prefetchMinPadM` on both maps: refetch every few hundred metres of travel); a failed fetch keeps the last shapes, quietly.
- **Planned routes** (`features/routes`, `public.routes`): owner-only, written only through `save_route` /
  `rename_route` (definer in `private`, `auth.uid()` rows), deleted by RLS; `prepare_route` cuts zones at insert and a
  `privacy_zones` trigger cuts saved routes. Corridor + loop maths live once in `private.line_corridor` / `line_loops` /
  `capture_area` (capture and `project_route_capture` both call them; the projection applies the 50 m minimum too). Snapping goes through `RoutingProvider` (`routing.ts`); only
  `mapboxDirections.ts` calls the Directions API. The followed route lives on the phone (`qabza.followRoute`) and is
  cleared on sign out. Auto-built loops (`autoLoop.ts`, pure, injected `path` / `project`) route a few candidates through
  `RoutingProvider.path` (tuning in `autoLoopConfig`) and score only those with `project_route_capture`: never dozens.
- **Voice directions** (step 50, `features/routes/voice`): turns come from the route's line on the phone for every
  route (`routeTurns.ts`, no street names, nothing stored); `routeGuide.ts` (pure, tuning in `voiceConfig`) says joined
  / turn early (80 m, ride 150 m) + at it / off route (40 m for 10 s, repeat ≤ every 2 min) / back on route / loop
  closing / arrived, and never how to get back to the route (directions are a hint). `routeVoice.ts` is fed by the
  location task like `liveClaim` (screen off), catches up silently after a restart, speaks only the newest fix's words.
  Speech goes only through `voiceOutput.ts` → `modules/qabza-voice` (ducks music, never stops it; iOS "audio"
  background mode via `withVoiceAudioMode`). iOS never fails silently (B10): main queue only, the audio session falls
  back to simpler options and speaks anyway, and `speak` resolves with a status that `voiceOutput` logs (`logCode`)
  along with a missing module. On by default while following (`voiceDirections` record option + the
  recorder's mute button).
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
  calls `modules/qabza-live-activity`, driven by `liveReadout.ts` (open app's tick + location task; started only with the app
  open, as iOS requires). `QabzaRecordingAttributes.swift`
  exists twice (module + target) and a test keeps them equal. Content is formatted words and numbers only (never a
  place), the estimate always labelled; the clock counts natively (`timerStart`), other updates ≥ `liveActivityMinUpdateMs`
  apart. Strings come from `en.ts` through the attributes; Swift holds no UI text. Pace (speed for cycling, step 49) is
  the recorder's own average, hidden (nil) under `paceMinDistanceM`, "Paused" while paused; changing the attributes'
  shape needs a version bump (an installed widget decodes the old shape).
- **Notifications** (`features/notifications`, migration 19): rows in `public.notifications` are written only by the server
  (capture trigger, `check_progress`), read through `my_notifications` (definer: the taker's name, never their activity,
  cells or places), marked read with the ids on screen. Pushes are opt-in per type (`notification_settings`, written by
  `set_notification_settings`); the app asks the system only after the player turns a type on. Only `pushClient.ts`
  imports expo-notifications (ESLint). Push text is built in SQL (`due_pushes`), English, never with a location; data
  carries the kind and, for capture ready, the player's own activity id. Batching, the quiet hours' times and retention
  live in `private.notification_config`. **Quiet hours** (migration 38) are off until the player turns them on
  (`notification_settings.quiet_hours`, written only by `set_quiet_hours`; `due_pushes` holds all but capture ready). They
  are not a push type: kept beside the types in `NotificationPreferences`, so the switch never counts in `anyOn` /
  `turnedOn`, prompts or registers; `set_notification_settings` (installed builds) never touches them. Sign out calls `forgetPushToken` first; a new kind adds an enum value, a row text, a
  push text and a target in `pushData.ts`. Only a change that turns a type on prompts or registers (`turnedOn`;
  turning one off returns `kept` and leaves the shown notice); a failed token stays failed for the session (no retry
  per switch); onboarding explains a refused or failed choice in an alert after joining. **iPhone without APNs**
  (`pushDelivery` = `local` unless `EXPO_PUBLIC_IOS_PUSH=apns`): no token; `localPushRunner` reads `my_notifications`
  and `pickLocalNotices` shows new rows as local notices (types, batching, gap/cap and the player's quiet hours mirrored, by the
  phone's clock; first check on a phone shows nothing) at launch, on return, every 3 min while JS runs, and in an
  `expo-background-task` task; sign out / all off stop the task and reset `qabza.localPushes`. The one local notification is the recorder's "loop closed" notice
  (`showLoopNotice`, channel `qabza-loops`, vibrates, words + area only, data `loop_closed` → `/record`), posted by
  `liveClaim.ts` only when the app isn't in front and the `loopAlerts` record option is on; in front it's one Success
  haptic + `LoopClosedChip`. It has one fixed identifier: a newer loop replaces it and `startActivity` dismisses it. Laps don't repeat it (an area with a quarter of its cells in an announced one is the same
  loop). **Said later than capture closes it**: the estimate counts a loop at 20 m, but it is announced only once the
  trail touches its earlier line within `loopTouchDistanceM` (5 m) so that the closed line winds around the loop
  (`trailTouch.ts`), the trail is back on the player's land (`reachedLand`), or the player pauses / finishes
  (`flush(true)`); a flush because fixes went quiet (`flush(false)`) never closes a gap. The chip also
  shows on the save screen (finishing can be what closes the loop).
- **Push taps while Android rebuilds the app** (`plugins/withHeldIntent.ts`): killed in the background but still in recents,
  Android recreates MainActivity with its old intent and sends the tap to `onNewIntent`, which Expo's delegate wrapper
  drops while expo-updates loads the app. MainActivity holds that intent until the app has loaded and clears the old one.
  Release builds only (debug loads at once), so check it on a release APK: `am kill`, then a tap.
- **Dead push tokens** (migration 37): a refused ticket removes its token at once; an uninstall shows only in Expo's delivery
  receipt, so accepted tickets wait in `private.push_receipts` (a day at most), `check_push_receipts` asks once they are
  15 minutes old and removes `DeviceNotRegistered` tokens not registered again since the send. Called by
  `run_notifications` only while rows wait; a pass with nothing due writes nothing.
- **iOS entitlements**: only what a feature needs. Expo adds Sign in with Apple whenever expo-apple-authentication is
  installed, so `plugins/withoutAppleSignIn.ts` removes it unless `EXPO_PUBLIC_APPLE_SIGN_IN=on`; the `ios-unsigned`
  workflow also strips push (and HealthKit on request) for free Apple ID / xtool installs. Every purpose string says why.
- **Sign-in providers** (step 27): Google and Apple go through `signInWithIdToken` in `features/auth/api.ts`; only
  `googleAuth.ts` / `appleAuth.ts` import their SDKs (ESLint). Apple uses a SHA-256 nonce; Google can't (Skip nonce
  check on the provider). Each button shows only when its env is set (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`,
  `EXPO_PUBLIC_APPLE_SIGN_IN=on`, iOS); every provider lands in the same onboarding (display name) via SessionGate. An
  iOS build without `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (xtool installs) signs in to Google through Supabase's page in the
  auth sheet (`googleBrowserAuth.ts`, PKCE, redirect `qabza://auth-callback`, which must be in Supabase's Redirect URLs).
  Sign out (`AccountActions`) asks first only while an activity is recording or paused (`hasUnfinishedActivity`): it
  discards local trails; a failed check asks too.
- **Crash reports** go only through `lib/telemetry.ts` (Sentry, ESLint-enforced): off in dev and without a DSN; no PII,
  screenshots, view trees, console breadcrumbs, request bodies, traces or replays (both replay rates set to 0); every
  event and breadcrumb passes `telemetryScrub.ts` (coordinates, fractional numbers, URL queries). `logCode` adds a
  code-only breadcrumb. New data sent to Sentry needs the same review.
- **Crash screen** (step 36, `features/crash`): release builds route fatal JS errors (global handler) and render errors
  (`CrashBoundary`, under `I18nProvider`) to `CrashScreen`, reported with `reportCrash`; Restart = `reloadAppAsync`, and a
  recording resumes through launch recovery. Development keeps the red error screen.
- **Offline** (step 36): `lib/network.ts` is the one connection state: `offline` (expo-network), `serverDown` (the
  Supabase fetch got no answer or a 502–504/52x while online; any answer clears it), else `online`. `onReconnect`
  retries the upload queue and watch imports and reloads own data. `OfflineBanner` sits inside `TopBar`; screens that load
  server data show `LoadProblem` (offline text + Try again) instead of only an error. Only the player's own data is kept
  between launches (`lib/ownCache.ts`, `qabza.cache.*`, tagged with the user id, Zod-parsed, cleared on sign out):
  profile, activity list (newest unfiltered page), profile stats, progress (not rivals), own territory shapes (last fetch
  with some, ≤ 400 K chars; dropped when a privacy zone is added). Boards, feed, inbox, badges and other players are never cached. An offline launch keeps the
  stored session (`readStoredSession`: Supabase reports none when an expired token can't refresh) and the cached profile;
  only a missing profile row (`PGRST116`) or no copy reaches "account error". The Mapbox tile cache is 300 MB
  (`mapConfig.tileCacheBytes`, TileStore `disk-quota`); no offline downloads.
- **The profile picture** is `avatars/<uid>/avatar.jpg` (private bucket, JPEG ≤ 512 KB, Storage RLS on that exact
  path), resized to 512 px on the phone (`pickAvatar`). Storage files don't cascade: `deleteAccount` removes it
  through the Storage API before `delete_account`, and stops if that fails.
- **Old builds must update** (step 56, `features/app-update`, migration 34): the owner sets the lowest `version` per
  platform (and its store link, '' until in the store) by hand with `scripts/set_min_app_version.py`, never on every
  build. The app compares its config `version` (= the native one: `runtimeVersion` policy appVersion) with
  `public.app_min_version` on open and on each foreground; under it `UpdateGate` replaces the whole app with
  `UpdateRequiredScreen` (store link → opens it; none → Android closes the app, iOS says to install the new build).
  Fail open: no answer / timeout / bad answer uses the last minimum seen (`qabza.minAppVersion`), none = no block.
  A recording or paused activity is never interrupted (the block waits until it's saved or discarded).
  `public.app_min_version` is the one function `anon` may call (security definer: anon has no private schema, the
  answer names no player, and it must work before sign-in). Uploads send `app_platform` / `app_version`; a build under
  the minimum gets `QB426`, which both upload queues retry (never "rejected"), so unsent trails upload after updating.
  Builds that send no version (before step 56) are let in.
- **Version numbers and "App version"** (B9, `features/app-version`): 0.x until launch, which is 1.0.0 (1.9.1 became
  0.9.1; history entries keep their old numbers). `version` lives in `app.config.ts` and `apps/mobile/package.json`
  (+ its lockfile entry); a new `version` is a new runtime, so it ships only with new builds. Account's last row shows
  "Version x.y.z" and the JavaScript it runs (`bundle.ts`: an EAS Update by its group id's first 8 characters, the one
  `eas update` prints; "As installed" for the build's own; "Development build"); it opens `profile/app-version`, the
  same lines as selectable text, then every version newest first (`releases.ts`, dates as `YYYY-MM-DD`), the running one
  marked and open. One entry per version (owner, 2026-12-12): an EAS Update adds its lines to the running version's
  notes (`en.ts` `appVersion.notes`), never its own entry; no dot or pop-up after an update. Notes are plain words for
  players: no step numbers, file names or tech terms (`releases.test.ts` also checks the newest entry is the config's
  version).

---

**Last Updated**: 2026-12-13
