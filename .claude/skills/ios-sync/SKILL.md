---
name: ios-sync
description: Bring Qabza's iOS side up to date with Android (parity + Apple App Review rules + iOS-only extras), then give the exact steps to put the current build on the user's iPhone from Windows with xtool and a free Apple ID. Only runs when the user invokes /ios-sync; never trigger it on your own.
disable-model-invocation: true
---

# iOS sync

The user has a Windows laptop and an iPhone, **no Mac and no paid Apple Developer account**. Qabza is one
Expo codebase, so "iOS up to date with Android" means: every Android-side change has its iOS counterpart in
config and code, iOS follows Apple's rules, and the iPhone runs the latest code.

The pipeline (why each piece exists is in [reference/xtool.md](reference/xtool.md)):

```
EAS Build (ios-unsigned profile)       Windows PC (WSL Ubuntu)                        iPhone
.eas/build/ios-unsigned.yml   --> scripts/eas_ios_download.py (.ipa) --> xtool install --> app (7 days)
(fallback: GitHub Actions .github/workflows/ios-unsigned.yml + gh run download)
 (expo prebuild + xcodebuild,           xtool signs with a free Apple ID
  signing off, push entitlement cut)    over USB (usbipd or iTunes relay)
```

xtool cannot build React Native (xtool issues #28, #364); it only signs and installs here.

Run the three phases in order. Report findings as a short table per phase; don't dump file contents.

## Phase 1: Is the iPhone build up to date?

1. In `apps/mobile`: `npx eas-cli build:list -p ios -e ios-unsigned --status finished --limit 1 --json --non-interactive`
   (its `gitCommitHash` is the build's sha); fallback builds: `gh run list --workflow ios-unsigned.yml --status success
   --limit 1 --json databaseId,headSha,createdAt,displayTitle` (no build yet → say so; first-time setup is in Phase 3).
2. `git rev-parse HEAD`, `git status --short`, and `git log origin/main -1 --format=%H` (read-only git only).
3. If the last build's `headSha` differs from what the user would build, list what changed for the app:
   `git diff --stat <headSha>..HEAD -- apps/mobile packages/shared` and `git log --oneline <headSha>..HEAD`.
   Flag changes that need a **new build** (anything under `apps/mobile`, `packages/shared`, `app.json`,
   `package.json`, new native modules) versus ones that don't (docs, data-only, server).
4. The GitHub fallback builds what is **pushed** (EAS uploads the local tree). Uncommitted or unpushed app changes won't be in the
   build; tell the user the exact commands to commit/push (Claude never runs them, see CLAUDE.md rule 3).
5. Last install older than 7 days → the app has expired on the phone; a re-install is needed even with no
   code change (re-signing the same .ipa is enough, no rebuild).

## Phase 2: Bring iOS up to date

### 2a. Android ↔ iOS parity (this repo)

Check each and fix what's missing; every fix follows `.claude/CODING_PRACTICES.md` and `apps/mobile/DESIGN.md`.

- `apps/mobile/app.json`: every `android` setting has an iOS counterpart where one exists:
  `ios.bundleIdentifier` (= `com.qabza.app`), icon, dark splash, permission strings (plugins'
  `ios.infoPlist` `NS*UsageDescription`, location strings above), `scheme` deep links.
  A new config plugin → read its docs for iOS options (e.g. `@react-native-google-signin/google-signin`
  needs `iosUrlScheme` once native iOS sign-in is turned on).
- `Grep` for `Platform.OS`, `Platform.select`, `*.android.tsx`/`*.ios.tsx`: each Android-only branch either
  has an iOS path or a comment saying why iOS doesn't need one. Watch especially the location code: background
  tracking needs `UIBackgroundModes: location`, `NSLocationWhenInUseUsageDescription` and
  `NSLocationAlwaysAndWhenInUseUsageDescription` on iOS, a foreground service + notification on Android.
- New native dependencies since the last build (`git diff <headSha>..HEAD -- apps/mobile/package.json`):
  check each supports iOS and doesn't need a capability a free Apple ID can't sign (list in reference/xtool.md).
  If it does, the workflow must strip it like `aps-environment`, or the feature waits for a paid account.
- Behaviour that differs on iOS and has bitten RN apps: safe areas / notch, the swipe-back gesture on stack
  screens, `Modal` + keyboard, haptics (iOS has the Taptic Engine, keep `lib/haptics.ts` as the only entry),
  Dynamic Type at the largest sizes, dark mode status bar.
- Run `npm run typecheck`, `npm test`, `npm run lint` after any change.

### 2b. Apple App Review Guidelines

Go through [reference/apple-guidelines.md](reference/apple-guidelines.md). For each item report **OK /
Gap / Later (App Store only)** with the file that proves it. Fix gaps that don't need a paid account; list the
rest as App Store blockers. Re-read the live guidelines
(https://developer.apple.com/app-store/review/guidelines/) if the reference is more than ~3 months old, and
update the reference file and its date.

### 2c. iOS-only features

Suggest, don't build, unless the user says yes. Each one's free-account status is in the guidelines reference.
Ask once with AskUserQuestion which (if any) to build now.

After Phase 2 changes, update docs per CLAUDE.md rule 1 (WORK_LOG line, ARCHITECTURE_MAP if files were added).

## Phase 3: Install on the iPhone

Give the user **only the steps they still need**, as numbered commands, in this order. Check what's done
first: `wsl -l -v`, `wsl -d Ubuntu -- bash -lc "command -v xtool && xtool auth status"`,
`gh variable list` (the four `EXPO_PUBLIC_*` repo variables), `Get-Command usbipd`.
Full commands, first-time setup and troubleshooting: [reference/xtool.md](reference/xtool.md).

1. **One-time:** EAS `preview` environment set (repo variables only for the fallback); xtool installed in WSL Ubuntu; `xtool auth login` (Password mode, free
   Apple ID); USB to WSL working (usbipd, or the iTunes relay); iPhone Developer Mode on.
2. **Commit** the code (EAS uploads the local tree; the fallback needs it pushed).
3. **Build** (ask first: 15 EAS iOS builds a month): in `apps/mobile`,
   `npx eas-cli build -p ios --profile ios-unsigned --non-interactive --no-wait` (~10-15 min). Fallback: the GitHub
   workflow with the repo public for the run (`/ios-install` case B).
4. **Download:** `python scripts/eas_ios_download.py` → `.ios-build/Qabza-Release-unsigned.ipa` (gitignored).
5. **Connect** the iPhone (unlocked, "Trust this computer"), attach it to WSL.
6. **Install:** `wsl -d Ubuntu -- xtool install /mnt/d/Developer/Qabza/.ios-build/Qabza-Release-unsigned.ipa`
7. **First launch:** Settings > General > VPN & Device Management > trust the Apple ID; open Qabza.
8. Remind: expires in 7 days → repeat steps 5-7 with the same .ipa (no rebuild) unless code changed.

The phone can't reach the local Supabase stack from CI-built apps unless `EXPO_PUBLIC_SUPABASE_URL` is a LAN
address; the default is the hosted Supabase project (not created yet). Make sure hosted migrations are pushed if the build needs new tables/RPCs.

End with a one-line status: "iPhone build: up to date / N commits behind; iOS gaps fixed: X; App Store
blockers: Y."
