# Work Log

One short line per completed feature or task, newest first.
Format: `- YYYY-MM-DD: what was done`

---

## 2026-12

- 2026-12-12: A phone lying still no longer drags the live trail, its dot or the distance around: they use the server's 5-15 m standing-jitter radius instead of a flat 5 m (S22 indoor Wi-Fi/cell fixes hop 3-13 m); `scripts/gps_rest_check.py` measures it on a USB phone.

- 2026-12-13: Step 36: Qabza works offline (opens signed in with your saved profile, activities, progress and territory; offline / can't-reach-Qabza line; uploads retry on reconnect; offline states with Try again), shows a crash screen with Restart, and keeps more map tiles (app 0.10.0).

- 2026-12-13: Step 58 (exact territory shapes) moved to an "After launch" section at the end of build-plan-2, and a new `docs/decisions.md` lists the big owner decisions with pointers to their details.
- 2026-12-13: Version numbers are 0.x until launch (1.9.1 is now 0.9.1, new Android build), and Account shows the version and update it runs, opening an "App version" screen with each version's notes in plain words.
- 2026-12-12: Walk fixes (B8): a dashed line shows where a loop closed short of its start, hold to finish ends the moment it fills (without losing the next tap), and activity stat tiles no longer break words.
- 2026-12-12: While recording, the map's dot now glides from fix to fix with the camera (and the trail's end with it) instead of jumping once a second, on iPhone and Android.
- 2026-12-12: Step 57: the unsigned iPhone .ipa now builds on EAS (`ios-unsigned` profile, custom build, `eas_ios_download.py`) and installs with xtool; the GitHub workflow stays as the fallback.
- 2026-12-12: Phase B leftovers (1.9.1): push taps open their screen after Android kills Qabza, uninstalled phones' push tokens are removed, the old "Loop closed" notice goes, largest-text fixes, and quiet hours are now an opt-in switch (pushes go out when due).
- 2026-12-11: Recording now starts reliably after turning Location on from Start, and the recorder stays readable at the largest text.
- 2026-12-11: Phase B device check fixes (1.9.0): dot on the trail, live notification, Location-off guard, Discard and "too short"; "Loop closed" only when really back; loops take every square at least 25% inside.
- 2026-12-11: Step 50: spoken directions on a followed route (turns from the line, off route / back on route, loop closing, arrived), over music, screen off, mute button.
- 2026-12-10: Step 48: step count (live, save, summary, detail, Progress total), stored per activity; step cadence helps catch slow vehicles.
- 2026-12-10: English only: Urdu strings archived in apps/mobile/archive/urdu (out of the build, lint and tests), Urdu tests removed.
- 2026-12-10: Step 56: builds under a server minimum (set by hand per platform) show only "Update Qabza" and can't upload; fails open, waits for a recording.
- 2026-12-10: Post 4 media: a 5-slide carousel (Instagram PNGs, LinkedIn PDF) drawn by a script, with alt text.
- 2026-12-10: Build-in-public post 4 (first real build: standing still claimed land, the Disk IO limit) for LinkedIn and Instagram, a weekly "Can I cheat my own app?" reel plan, and a Unicode-bold script for LinkedIn text.
- 2026-12-10: Step 49: pace (speed for cycling) on the iPhone Lock Screen / Dynamic Island and in Android's recording notification, which now follows the live stats (app 1.6.0).
- 2026-12-10: Step 47: a Hybrid (walk + run) activity type, and sprints are no longer taken for vehicles (12.5 m/s step, 8.5/9.5 m/s over 60 s with the phone's on-foot hint, 7 m/s over 5 min).
- 2026-12-10: CI uses fewer Actions minutes: it runs on PRs only (not again on main) and skips docs/marketing-only PRs.
- 2026-12-10: Phase A review: one too-fast GPS fix no longer splits the trail (server + live estimate), Sign out asks first while recording, WSL capped at 4 GB.
- 2026-12-10: Phase A device check on the emulator: all items pass; fixed the live estimate never showing a loop closed against your own land, a loop closed just before Pause missing from the number, the map's area chip staying stale after losing signal, and the summary calling a too-short walk "too rough".

- 2026-12-10: Privacy zone confirmations now say removed territory is gone for good (step 45, owner chose no restore).
- 2026-12-10: A walk now closes a loop against land you already hold: finish an open loop later, or fence an area with your own territory within 1 km, and the inside is claimed (rival land inside taken, privacy zones left out); the live estimate and "Loop closed" alert count it too.
- 2026-12-10: Push notifications: turning a type off no longer asks or shows an error, a build that can't get push says so once, onboarding explains a refused or failed choice, and iPhone builds without a paid Apple account show notifications themselves while Qabza is open, recording or refreshed in the background.
- 2026-12-10: Recording permission questions (location, screen-off, motion, notifications) are asked once and remembered; after that a quiet line over Start and a row in Recording options / Account lead to Settings, and the recording map shows your and other players' territory under the trail.
- 2026-12-10: Neighbouring territories on the map no longer overlap or cross (shared borders follow the exact cell edge, small patches inside someone else's land stay visible), and the map's area chip updates as soon as a capture finishes.
- 2026-12-09: The live claim estimate now counts closed loops (same rules as the server, privacy zones left out); closing a loop buzzes and shows its area, or sends a vibrating notification with the screen off, once per loop, with an option to turn it off.
- 2026-12-09: Cut the context loaded into every Claude request: CLAUDE.md status shortened, per-feature rules moved to `.claude/FEATURE_RULES.md`, and the architecture map, quick start and skill guide are now read on demand.
- 2026-12-09: The trail corridor is now about 10 m wide (5.5 m each side, was 20 m) for every activity type, so a 1 km walk claims about 1.1 ha; tails still reach their loop, drifting laps still count once, the live estimate and tour text match.
- 2026-12-09: A closed loop now earns only the area it encloses (no 10 m strip outside it); the way to and from a loop keeps its corridor, laps count once, and drawn routes project the same way (nothing under 50 m).
- 2026-12-09: Standing still no longer claims land: GPS jitter is ignored and an activity under 50 m of movement claims nothing ("too short" in the inbox); the live estimate stays 0 until then.
- 2026-12-09: Android recording notification fixed: notification permission asked once before the first recording, and the notice is quiet, shows on the lock screen and opens the recorder when tapped.
- 2026-12-09: A pause or GPS gap no longer breaks a loop: resumed within 30 m the trail joins (server capture, live estimate and drawn trail), never across anti-cheat drops.
- 2026-12-09: Instagram slides and profile banner re-rendered at 4:5 so posts aren't cropped; posts 2 and 3 got their own cover art.
- 2026-12-09: Build plan 2: fixes and features from real use plus the unfinished steps, in running order.
- 2026-12-09: Knowledge graph repair script (markdown heading nodes, shared-import placeholders), run after every `/update-graphify`; skill guides kept out of the graph.
- 2026-12-09: Build-in-public post 3 (first look) ready to post: emulator screens of a simulated walk, 7 Instagram slides and a LinkedIn PDF, captions with alt text.
- 2026-12-07: Cloud Disk IO fix: one capture worker instead of two, pg_cron run history pruned nightly, idle notification passes skip the push steps (the Free instance ran out of IO budget with 8 players).
- 2026-12-06: Marketing folder on GitHub: LinkedIn posts 1–2 and a matching Instagram folder (posts 1–2 captions, alt text, a 6-slide carousel for post 1).

- 2026-12-03: Step 26b-3 remaining on-screen checks: iOS build compiled, Health Connect imports with routes (route permissions declared, endless paging fixed), routes drawable over territory, back buttons on cross-tab screens, themed dialogs, a recording pill that fits, and a light-mode pass.
- 2026-12-03: Step 29b iOS extras: a recording Live Activity on the Lock Screen and Dynamic Island (claim estimate, distance, moving time) and opt-in saving of finished recordings to Apple Health with their routes.
- 2026-12-03: Step 29 iOS parity: Apple Health (HealthKit) workout imports with Strava trusted on iOS, Watches and apps on iOS, iOS tab-bar insets, Apple sign-in entitlement only when on, clearer purpose strings, and an unsigned iOS build workflow for xtool.
- 2026-12-03: UI rework R3: Me · Capture · Social tabs (floating Android tab bar), top bars and full-screen map layouts for recording, saving and routes, a Social feed of friends' activities with an opt-in public feed, inbox cards with distance and time, and new join / sign-in screens.
- 2026-12-02: Step 28 notifications: in-app list behind a bell on the map, opt-in pushes per type (territory taken batched with quiet hours, capture ready, badges and levels) chosen in onboarding and Account, sent server-side through Expo.
- 2026-12-02: Step 27 cloud plumbing: cloud Supabase project with all migrations, Google + Apple sign-in, Sentry crash reports with coordinate scrubbing, EAS build profiles, update channels and env per profile.
- 2026-12-02: Step 26b-1 emulator checks (closed early): Urdu paused to English only, RTL compass, 2× text segment labels, skins showing on return to the map, invite link with Friends open; remaining device tests moved to the end.
- 2026-12-02: Step 26 watch sync: Health Connect imports (trusted apps, new workouts only, overlaps skipped) through upload_activity with full territory, Watches and apps screen, skipped workouts in the inbox.
- 2026-12-02: Step 25 seasons: monthly season board, automatic weekly city competitions with time left, 12 badges and badge-unlocked territory skins (non-cash rewards only).
- 2026-12-02: Step 24: Social: friends by invite code (requests, accept, remove, share link), leaderboards for this week and all time (everyone, friends, or by city/country), and profile pictures visible to all players.
- 2026-12-02: Step 23: Progress: server-computed XP (distance + new + taken land, daily streak bonus) and levels, XP bar, rivals by name, personal bests, getting-started challenges and a private profile picture.
- 2026-12-02: Step 22: Routes II: Build a loop (target distance with less / more, start near me or at the map centre, "prefer new land" scoring a few routed candidates by projected new + taken area, new loop, save); shared routes deferred.

- 2026-12-02: Step 21: Routes I: draw routes on the map (tap-to-add, snap to paths via Mapbox Directions, undo / redo / clear), live distance, server-projected capture with a Loop closed badge, owner-only saved routes cut by privacy zones, and follow a route under the live trail from the Record tab.

- 2026-12-02: Step 20: Profile segments (Progress / Activities / Inbox), server-side activity search (name, type, period) with rename, and a "needs attention" inbox (waiting uploads, activities that earned nothing with the reason, dismiss one or all).

- 2026-12-02: Step 19: recording v2 (pre-start panel, live claim estimate, Start-moving chip, hold-to-finish, save screen with auto name + note, summary → detail link) and phone motion hints that drop vehicle segments with a phone_vehicle flag.

- 2026-12-01: Step 18: welcome hero (Join / Sign in), placeholder terms + privacy pages, 6-card game tour, map area chip, and English / Urdu (typed strings, Noto Nastaliq, RTL with reload, Western digits).

- 2026-12-01: Step 17 tooling: themed Android Alert dialogs, battery-saver guide screen, field-report script and release-APK setup (device field test deferred to step 26b).

- 2026-12-01: R2: Truck Art applied to every screen (caps headings, overline labels, pill buttons, marigold chips, claimed area as the summary's big number), checked in dark, light and large text; map camera survives a theme switch.

- 2026-12-01: Redesign R1: "Truck Art" palette in dark and light (following the phone's setting), colour-blind and contrast tests for both, indigo night and lavender day maps, Big Shoulders headings and the new "Compass Q" app icon.
- 2026-12-01: Picked the "Truck Art" palette and "Compass Q" logo from 20 + 20 explorations, wrote the redesign chat prompts (docs/redesign-prompts.md) and extended the build plan with the reference app's features (steps 18–31).
- 2026-12-01: Step 16: QABZA's visual identity (docs/DESIGN.md), theme tokens on every screen, our own night Mapbox style, a colour-blind-safe territory palette, new app icon, and the claim moment with motion and haptics.
- 2026-12-01: Step 15: anti-cheat basics: mock-location fixes rejected at upload, vehicle-speed and impossible-acceleration stretches dropped by capture, and flagged activities show the reason in the summary and history.

- 2026-12-01: Step 14: privacy zones (fixes and territory inside them removed, also retroactively), simplified routes kept for history, raw trails deleted after 30 days, and a Privacy and data screen with zone management and data export.

- 2026-12-01: Step 13: Profile tab with stats (area held, activities, distance), paged activity history and an activity detail map.

- 2026-12-01: Step 12: territory on the map: smooth per-owner shapes rebuilt with every capture (previous owners too), a viewport RPC that shows shapes, names and total area only, mine solid-outlined vs others dashed, tap for owner + area, and a local fake-city seed script (200 players) for performance checks.
- 2026-12-01: Step 11: contest rules: the most recent activity to cover a cell owns it (no decay), whatever order uploads arrive in; late uploads only win where they're still newest, and the summary shows new / taken from others / too-late area.
- 2026-12-01: Step 10: capture worker: uploads queue themselves and two pg_cron workers capture them in the order they were walked (region locks, retries, deterministic for overlapping uploads); the activity summary shows covered / new / challenged area as soon as the server finishes, over Realtime.
- 2026-12-01: Step 9: loop capture: wherever a route comes back within 20 m of itself (or crosses itself) the enclosed area is captured on top of the corridor, figure-eights give two areas, tails keep their corridor, and each activity records its enclosed area in m².
- 2026-12-01: Step 8: server-side corridor capture: trails are cleaned (bad accuracy, teleports, vehicle speed and signal gaps earn nothing), buffered into a 20 m corridor and claimed as 10 m grid cells in a new `cells` ownership table; other players' cells are recorded as challenged for the contest rules.
- 2026-12-01: Step 7: finished activities upload to the server (`activities` table + validated, idempotent `upload_activity` RPC that computes distance server-side); an offline-safe SQLite upload queue retries with backoff, shows uploading / waiting for network / uploaded, and deletes the phone's copy of the trail once the server has it.
- 2026-12-01: Step 6: activity recorder (walk / run / cycle) that keeps recording in the background with the screen off, saves every GPS point on the phone first, resumes or finishes after a crash, warns honestly when GPS is lost, and shows a big live distance / time / pace screen with the trail on the map.
- 2026-12-01: Step 5: Map tab with Mapbox Outdoors behind a provider-neutral `QabzaMap` wrapper, location puck that follows the player, recenter button, foreground-only location with a plain-language rationale screen.

## 2026-11

- 2026-11-30: Step 4: email OTP sign-in with a session gate, display-name onboarding, sign out, and one-tap account deletion (server-side cascade, pgTAP-tested).
- 2026-11-30: Step 3: local Supabase (CLI v3) with PostGIS + pgTAP, `profiles` table with RLS and a signup trigger, pgTAP tests, generated DB types, and a CI database job.
- 2026-11-30: Step 2: Expo SDK 58 app shell (apps/mobile) with Expo Router Map / Record / Profile tabs, Zod-validated env, React ESLint rules; dev build runs on the Android emulator.
- 2026-11-30: Added the rule to script repeated mechanical tasks as Python scripts in `scripts/` to save tokens.
- 2026-11-30: Step 1: npm-workspaces monorepo (Node 26 LTS pin, strict TS, ESLint + Prettier, Vitest), packages/shared with a Zod trail-point schema, and CI on PRs.
- 2026-11-30: Decided the architecture (Mapbox, expo-location + SQLite recorder, async PostGIS capture worker, Supabase Free plan) and wrote docs/build-plan.md with 21 step prompts.
- 2026-11-30: Set up QABZA: game design doc (trail + loop capture, PostGIS, grid ownership, privacy, open questions) and the Claude docs and skills adapted from the earlier MacroFix setup.
