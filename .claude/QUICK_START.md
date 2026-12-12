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
In `apps/mobile/.env` set `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321` (emulator → host) and
`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to `PUBLISHABLE_KEY` from `npx supabase status -o env`, and
`EXPO_PUBLIC_MAPBOX_TOKEN` to a Mapbox **public** `pk.*` token (account.mapbox.com → Tokens); the app and build refuse
to start without all three. No Mapbox secret downloads token is needed (@rnmapbox/maps 10.3).

## Checks (same as CI)

```bash
npm run typecheck                # root configs + every workspace's own typecheck
npm run lint                     # ESLint flat config, type-checked (typescript-eslint strict)
npm run format:check             # Prettier (npm run format to fix); *.md and .claude/ are skipped
npm test                         # Vitest across workspaces (npm run test:watch for watch mode)
npm run test:integration         # *.integration.test.ts against the local Supabase stack (db:start first)
```

Add a dependency to one workspace: `npm install <pkg> -w @qabza/shared`. In the app, use
`cd apps/mobile && npx expo install <pkg>` so versions match the Expo SDK.

## Mobile app (Expo dev build, not Expo Go)

```bash
npm run android                  # prebuild + compile + install the dev build on the running emulator/device
npm run dev:mobile               # Metro for the installed dev build (after the first `npm run android`)
```
Native code changes (new native package, config plugin, app.config.ts) need `npm run android` again; JS changes only
need Metro. A new route needs one `npx expo start` (or `npm run dev:mobile`) in `apps/mobile` to regenerate the typed
routes in `.expo/types/router.d.ts` before `npm run typecheck` accepts `router.push('/new-route')`. `apps/mobile/android/` is generated (gitignored) and `npm run android` does **not** re-apply new config
plugins to an existing one: after adding a plugin run `cd apps/mobile && npx expo prebuild -p android --clean --no-install`
first (symptom: Gradle "Could not find com.mapbox..."). First build takes ~15 min. The local native modules
`apps/mobile/modules/qabza-motion` (Kotlin + Swift), `qabza-health-intent` and `qabza-recording-notice` (Kotlin, Android
only), autolinked from
`modules/`, also need that `prebuild --clean` after they change; a build without it records fine, just without motion hints. Health Connect (`react-native-health-connect`, step 26,
minSdk 26 via `expo-build-properties`) also needs one `prebuild -p android --clean` before the next `npm run android`;
the emulator needs the Health Connect app (Android 14+ has it built in) to test watch sync.
Test workouts come from the Health Connect Toolbox (`androidx.health.connect.client.devtool`, installed on the AVD):
Insert Health Record → Activity → ExerciseSession, set times with the dialogs' keyboard mode (it saves them an hour
earlier than shown; the default start, now − 30 min, saves as shown), Add route per point. Route points are spread
evenly over the session, so a few points over 30 min import but earn nothing (gaps > `max_gap_s`): fine for the import
paths, not for a capture check. Tap SAVE directly (Back with the keyboard open leaves the form unsaved). For the trusted
path, add the Toolbox to `private.trusted_import_apps` locally only (delete the row afterwards; never in a migration).
Play `closed-loop.gpx` (3 m/s) at 1× **as a run**: as a walk, the emulator's occasional late fix makes one 1 s step
of ~7.5 m, over walk's 7 m/s step limit, so the server and the live estimate split the trail there and the loop never
closes (seen 2026-12-10). Walk fixtures (1.4 m/s) are fine as walks, also at `--speed 2`. Device-check routes (pause
halves, tails, squares, standing jitter, a second player's crossings): `python scripts/device_check_gpx.py`.

**Release-like APK on a real phone (field tests)**: USB debugging on, phone in `adb devices`, local stack running.
```bash
cd apps/mobile && EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 npx expo run:android --variant release --device <id>
adb -s <id> reverse tcp:54321 tcp:54321   # phone's 127.0.0.1:54321 → PC (redo after each replug)
```
The release APK bundles the JS (no Metro) and is signed with the debug key. Plain http is allowed only because the
Supabase URL is http (`plugins/withLocalCleartext.ts`). Recordings made away from the PC stay queued in SQLite and upload
once the phone is plugged in again with `adb reverse` set. Low memory: `npm run db:stop` and `gradlew --stop` around the build.
Analyse what came back with `python scripts/field_report.py --email <phone account>`.

**Windows "Filename longer than 260 characters" (ninja)**: enable long paths (`LongPathsEnabled=1`) *and* replace
`%LOCALAPPDATA%\Android\Sdk\cmake\3.22.1\bin\ninja.exe` with ninja ≥ 1.12 (github.com/ninja-build/ninja releases;
the bundled 1.10.2 ignores long paths). Done on this PC (old one kept as `ninja.exe.bak`).

## Scripts (`scripts/`, Python 3.10+, stdlib only)

Repeated mechanical tasks live here as scripts (CLAUDE.md rule 5). Run with `python scripts/<name>.py --help`.
Add a line per script.
```bash
python scripts/emu_ui.py list|tap|type|screenshot|wait   # drive the emulator by accessibility label (flow checks;
                                                     #   exits 2 while an animation keeps the screen busy: use screenshot;
                                                     #   recording, the gliding dot keeps it busy: tap by coordinates, `adb shell input tap X Y`)
python scripts/emu_ui.py sign-in EMAIL               # LOCAL only: welcome → code from Mailpit → signed in
python scripts/gpx_fixtures.py                      # regenerate fixtures/gpx/*.gpx (synthetic Lahore routes, 1 fix/s)
python scripts/device_check_gpx.py [--out DIR]       # extra device-check routes into example/device-check (gitignored)
python scripts/gpx_playback.py fixtures/gpx/<f>.gpx # play a GPX into the emulator GPS in real time (--speed, --max-s;
                                                     #   --phone [--keep-mock] for a USB phone)
python scripts/phone_mock.py prep|restore            # USB phone mock setup / cleanup (not reliable for recordings, see below)
python scripts/gps_rest_check.py [--seconds 120]     # USB phone lying still: wander per source (gps/fused/network) + distance counted, metres only
python scripts/seed_territories.py [--me EMAIL]      # LOCAL only: fake Lahore city (200 players) + territory rebuild
python scripts/seed_territories.py --clear          # remove seeded players (do this before test:db / test:integration)
python scripts/seed_history.py --email EMAIL [--long-name --cells N]  # LOCAL only: worst-case Profile data (1,284 activities)
python scripts/seed_history.py --email EMAIL --clear [--name NAME]     # remove it (and restore the display name)
python scripts/brand_icons.py [--check]              # render app icon / adaptive layers / splash / iOS icon (docs/DESIGN.md §8)
python scripts/field_report.py --email EMAIL [--last N]   # LOCAL only: gaps, accuracy, speeds vs anti-cheat, flags, capture per activity
python scripts/graphify_fix.py [--check]            # after any graphify run: markdown heading nodes + drop @qabza/shared placeholders
python scripts/skin_patterns.py [--check]           # render territory skin tiles into apps/mobile/assets/skins (docs/DESIGN.md §2)
python scripts/eas_env_sync.py [--env NAME] [--dry-run]  # public env (cloud Supabase + apps/mobile/.env) → EAS environments
python scripts/eas_env_sync.py --github [--dry-run]     # same EXPO_PUBLIC_* values → GitHub repo variables (ios-unsigned fallback)
python scripts/eas_ios_download.py [--build <id>]       # newest finished EAS ios-unsigned .ipa → .ios-build/ (for xtool)
python scripts/unicode_bold.py DRAFT.md -o POST.txt # LinkedIn text: **marked** parts → Unicode bold (marketing posts)
python scripts/set_min_app_version.py --show [--cloud]                      # lowest app version + store link per platform
python scripts/set_min_app_version.py --platform android|ios|both --min X.Y.Z [--store-url URL] [--cloud]
                                                     # run by Claude, --cloud also needs SUPABASE_YES=true (after the owner's OK)
                                                     # builds under it see only "Update Qabza" (by hand, only when old builds must go)
```
Git Bash rewrites `/sdcard/...` paths for adb; set `MSYS_NO_PATHCONV=1` when calling adb directly.

## Database (local Supabase, Docker Desktop running)

```bash
docker ps --filter "name=supabase_"   # another project's stack up? npx supabase stop --project-id <id>
npm run db:start                 # local stack (API :54321, DB :54322, Studio :54323, Mailpit :54324)
npm run db:stop                  # stop it (keeps data)
npm run db:reset                 # recreate the DB from supabase/migrations
npm run test:db                  # pgTAP tests in supabase/tests/database
npm run db:types                 # regenerate packages/shared/src/database.types.ts (CI fails if it drifts)
npx supabase migration new <name>   # new migration (never hand-name it)
npx supabase db advisors         # security/performance lints before committing a migration
                                 # (expected: run_capture_worker search_path warning, a committing procedure can't pin it)
```
`db:start` fails with "failed to pull … postgrest:vX": `supabase link` pinned the cloud's service versions in
`supabase/.temp/*-version`, and the cloud can run one not published as an image; move that file aside (`rest-version`
was, 2026-12-03) and start again.
`npx supabase status` prints the local URLs and keys (local-only demo keys; never copy them into docs).
Capture runs by itself: one pg_cron job calls `private.run_capture_worker()` every 10 s (one job, not two: each cron
run costs disk writes, and the Free instance ran out of Disk IO budget with two; add `capture-worker-2` back under real load) (results in `public.capture_results`,
failures in `cron.job_run_details`); re-run one with `select private.requeue_capture('<activity id>')` in Studio.
Notifications: pg_cron `notifications` runs `private.run_notifications()` every minute (badge/level checks, then due
pushes posted to Expo with pg_net; answers in `net._http_response`, delivery receipts asked 15 min later via `private.push_receipts`); `expire-notifications` drops rows after 90 days.
Pushes go out only for players with a registered device, so locally nothing is sent unless a dev build registered one.
pg_cron's own run history (`cron.job_run_details`) is pruned nightly by `private.prune_cron_history()` (`prune-cron-history`,
keeps `private.cron_config.keep_history`, 2 days). Raw trails older than 30 days are deleted hourly by `private.expire_raw_trails()` (pg_cron `expire-raw-trails`);
activities keep their simplified `route`. Finished seasons and city weeks are recorded hourly by `private.finalize_contests()` (pg_cron
`finalize-contests`, a day after each ends); run it by hand in Studio to record them early in a local test. Territory shapes rebuild with each capture; after a bulk change or a `private.territory_config` tweak run
`select private.rebuild_all_territories()` (~18 s for the 200-player seed).
Sign-in codes land in Mailpit (http://127.0.0.1:54324). After changing `supabase/config.jsonc` or `supabase/templates/`,
restart the stack (`npm run db:stop` then `npm run db:start`).

## Cloud (step 27)

Supabase project `qabza` (ref in `supabase/.temp/project-ref` after `npx supabase link --project-ref <ref>`; Free plan,
Mumbai: it **pauses after a week without traffic**, so upgrade to Pro before public launch). EAS project
`@abdulrafey16504/qabza` (`eas login` first). Remote commands target the cloud only with `--remote`.
```bash
npx supabase db push --remote --dry-run          # list migrations the cloud lacks; then without --dry-run (needs --yes from an agent)
npx supabase db query --remote --read-only "<sql>"   # read-only checks on cloud
npx supabase db advisors --remote                # same expected warning as local
python scripts/eas_env_sync.py                   # after a key changes (Mapbox, Google, Sentry DSN, Supabase key)
cd apps/mobile && npx eas-cli@latest build -p android --profile preview      # installable APK against the cloud
cd apps/mobile && npx eas-cli@latest update --channel preview --environment preview --message "<what>"  # JS-only OTA
```
eas.json needs eas-cli ≥ 28 (`npx eas-cli@latest` resolves it). Sentry check: in a **preview** build, Account → "Send a
test crash report" (shown only on the preview channel with a DSN) crashes the app; the event lands in the EU project.
**Push notifications (step 28; Android delivery set up in step 53)**, one-time owner setup: create a Firebase project with the Android app `com.qabza.app`,
download `google-services.json` and add it as an EAS **file** env var `GOOGLE_SERVICES_JSON` (preview + production,
never committed); upload the Firebase service-account key (FCM V1) with `cd apps/mobile && npx eas-cli@latest credentials
-p android`; create an Expo access token (expo.dev → Access tokens, with "Enhanced push security" on) and store it in
Supabase Vault as `expo_push_access_token` (dashboard → Vault, or `select vault.create_secret('<token>',
'expo_push_access_token')` in the SQL editor). Push tokens differ per build: test on a preview build. Check:
`select platform, updated_at from public.push_tokens` in the cloud SQL editor after turning a type on. iPhone builds
leave `EXPO_PUBLIC_IOS_PUSH` blank (no APNs: the phone shows notifications itself); `apns` needs the paid Apple account.

**API proxy (Jazz blocks `*.supabase.co`, tested 2026-12-06)**: cloud builds use `https://qabza.abdulrafey16504.workers.dev`
(`API_PROXY_URL` in `scripts/eas_env_sync.py`), a Cloudflare Worker forwarding everything to Supabase. Its source is
`cloudflare/api-proxy/worker.js`, deployed by pasting it into the Cloudflare dashboard (free: 100k requests/day).
An OTA update must never need a native module the installed build lacks: bump `version` with every native change.

Never `supabase config push` the repo's `config.jsonc` to the cloud: it holds dev-only values (1 s resend, localhost
site URL, MFA off). Push only the auth keys you mean from a minimal config in a scratch folder (`supabase config push
--remote=<ref>` there). Cloud auth: email code 6 digits / 10 min, Gmail SMTP (custom SMTP is needed for the code
template on Free), Google provider = Web + Android client ids (web first), Skip nonce check on. Secrets live in EAS
(`SENTRY_AUTH_TOKEN`, visibility secret) and the Supabase dashboard (Google client secret, SMTP password), never here.
Updates reach only builds with the same app `version`: bump it with every native change. Each Android signing key
(local debug, EAS, Play) needs its own Google Android OAuth client (`eas credentials -p android` shows the EAS SHA-1).

## Android emulator

```bash
emulator -list-avds              # list virtual devices
emulator -avd <name>             # boot one (leave it running)
emulator -avd <name> -no-window -no-audio -gpu host   # no window; without -gpu host Mapbox can't draw or fit the map
adb devices                      # should list emulator-5554 as "device"
adb emu geo fix <lng> <lat>      # set a fake GPS position (test capture by sending a series of these)
```
From the emulator, reach host services at `10.0.2.2`. The emulator's Extended controls > Location can also play
back a GPX/KML route (Routes tab > Import GPX > `fixtures/gpx/*.gpx`, then play), useful for testing recording and
capture. Offline test: `adb shell cmd connectivity airplane-mode enable` (and `disable`); Metro's adb reverse keeps
working. Screen off: `adb shell input keyevent KEYCODE_SLEEP` (wake: `KEYCODE_WAKEUP`). Recorded points live in the
app's SQLite file `qabza-activity.db` (`adb exec-out run-as com.qabza.app ...` to inspect; never paste coordinates).

**Alternative: a real phone over USB** (the owner's Samsung S22, Android 16; set up 2026-12-04). It is a clean
development phone with no personal data: Claude may accept any prompt it shows and change any setting on it
(permissions, battery, location, accounts in the app) without asking. One-time: Settings →
About phone → Software information → tap Build number 7×; Developer options → USB debugging on; plug in a data cable,
tick "Always allow from this computer". Close the emulator so adb has one device (or `export ANDROID_SERIAL=<id>`).
```bash
adb devices -l                   # phone listed as "device" (not "unauthorized": re-tap Allow on the phone)
scrcpy --stay-awake --no-audio   # mirror + control the phone in a PC window (winget install Genymobile.scrcpy)
python scripts/emu_ui.py list    # emu_ui.py works on the phone too (taps system permission dialogs as well)
npm run android                  # dev build on the phone (Metro over USB via adb reverse); or install a preview APK:
adb install -r <preview>.apk     # preview build talks to the cloud: recordings upload over mobile data, no cable needed
adb logcat -s ReactNativeJS | grep qabza-fixes   # while recording, once a minute: fix batch sizes + gaps (ms, no positions);
                                 #   iPhone: `idevicesyslog | grep qabza-fixes` in WSL (USBMUXD_SOCKET_ADDRESS as in /ios-install)
```
A dev build against the local stack needs `adb reverse tcp:54321 tcp:54321` and `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
(not `10.0.2.2`, which is emulator-only). `adb emu geo fix` is emulator-only; on the phone use the method below
(anti-cheat drops mocked fixes by design).

**Don't test recordings with mock GPS on the phone** (tried 2026-12-09): even with all three providers mocked, airplane
mode and Location toggled off and on, the real position still reached the trail a few minutes in. With Location off for the whole run, mocked fixes are
blocked too ("GPS lost", 0 m). Use the emulator for
simulated routes and the phone for real walks only. `phone_mock.py restore` cleans up the phone after an attempt.
`adb shell input keyevent KEYCODE_SLEEP` / `KEYCODE_WAKEUP` lock and wake it.

## iPhone (no Mac)

EAS builds the unsigned .ipa (`ios-unsigned` profile in `apps/mobile/eas.json` + custom build
`apps/mobile/.eas/build/ios-unsigned.yml`: Release, signing off, Apple sign-in + APNs entitlements cut, env from the EAS
`preview` environment, preview channel); xtool in WSL signs it with a free Apple ID. Free plan: 15 iOS builds a month,
so ask the owner before each one. `/ios-sync` checks iOS parity and Apple's rules, `/ios-install` gives the exact steps.
```bash
cd apps/mobile && npx eas-cli build -p ios --profile ios-unsigned --non-interactive --no-wait   # ~10-15 min
python scripts/eas_ios_download.py [--build <id>]     # newest finished build → .ios-build/ (gitignored), old .ipa kept
```
Fallback (EAS builds used up, or a Debug build): `.github/workflows/ios-unsigned.yml` on a macOS runner. Actions
minutes are used up, so the owner makes the repo public for the run and private after. It reads repository variables:
`python scripts/eas_env_sync.py --github` (rerun after a key changes).
```bash
gh workflow run ios-unsigned.yml -f configuration=Release [-f healthkit=false] [-f live_activity=false]   # drop what xtool can't sign
gh run download <run id> -n qabza-ios-unsigned -D .ios-build
```
iOS app extensions live in `apps/mobile/targets/` (`@bacons/apple-targets`, step 29b: the Live Activity); Windows
can't prebuild iOS, so the EAS (or workflow) macOS build is the check (`npx expo config --type introspect` still shows the main
app's entitlements here). Apple Health (step 29) needs the `@kingstinct/react-native-healthkit` native module: Android builds also need one
`npx expo prebuild -p android --clean --no-install` for its Nitro dependency before the next `npm run android`.

---

**Last Updated**: 2026-12-13
