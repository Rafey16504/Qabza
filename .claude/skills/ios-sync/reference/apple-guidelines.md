# Apple rules checklist for Qabza

From the App Review Guidelines (https://developer.apple.com/app-store/review/guidelines/). The rule list was carried
over from an earlier project on 2026-11-30 and adapted for a GPS territory game: re-read the live page on the first
`/ios-sync` run and update this file and its date.
Status columns are filled in when the skill runs: **OK / Gap / Later (App Store only)**, with the proving file.

## Must hold now (test builds should already behave this way)

| # | Rule (short) | What to check in Qabza |
|---|---|---|
| 5.1.1(v) | "If your app supports account creation, you must also offer account deletion within the app." | Delete account removes trails, territory and the auth user |
| 5.1.1(ii) | Consent for data collection; purpose strings "clearly and completely describe your use" | Location purpose strings say *why* (recording your route to capture territory) and that tracking runs only during an activity |
| 5.1.1(iv) | Respect permission settings; offer alternatives when denied | "While using" only → capture still works with the app open; denied → explain Settings, the map still browses |
| 5.1.2(i) | Can't require system features (push, location, tracking) beyond what the core feature needs | Location is the core mechanic; push and "Always" location must stay optional |
| 2.5.4 | Background location only for its declared purpose | Background mode `location` used only while an activity is recording; stops when it ends |
| 5.1.1 / privacy | Location is sensitive: don't expose where users live | Privacy zones hide trail starts/ends near home; other players never see raw trails |
| 1.4.1 | Don't encourage risky physical activity | No incentives to enter private property, roads, or to play while driving; speed checks reject vehicle trips |
| 2.5.1 | Public APIs only, runs on the currently shipping iOS | Expo SDK builds with a current Xcode |
| 2.5.2 | No downloading code that changes features | EAS Update (if ever) only ships fixes within reviewed features |
| 2.5.16 | Notifications relate to the app's content | e.g. "your territory was challenged" only |
| 4 / HIG | iOS look and feel | Swipe-back, safe areas, Dynamic Type, dark mode, 44pt targets |

## Before the App Store (needs the paid program anyway)

| # | Rule (short) | Qabza status / action |
|---|---|---|
| 4.8 | Third-party login needs an equivalent privacy-friendly option | Add **Sign in with Apple** if Google sign-in ships |
| 5.1.1(i) | Privacy policy link in App Store Connect **and** in the app | Must explain location history, retention and who sees what |
| Privacy manifest | Required-reason APIs in `PrivacyInfo.xcprivacy` | `ios.privacyManifests` in `app.json` |
| App Privacy labels | Data types listed in App Store Connect | Precise location, fitness (distance, activity), user ID, user content (names) |
| 1.2 | User-generated content: filtering, reporting, blocking, contact info | Player names, clans, any chat or leaderboards |
| 3.1.1 / 3.1.2 | Digital goods and subscriptions only through in-app purchase | Any premium or cosmetics: StoreKit (e.g. RevenueCat) |
| 2.1 | Working back end, **demo account** in review notes | Reviewers can't walk Lahore: provide a demo account with existing territory |
| 2.3.7 | No trademarked terms in keywords | Don't use competing apps' names (e.g. other "Kabza" apps) |
| 5.2.1 | Own the name | QABZA trademark checked in Pakistan and target markets (see `docs/game-design.md`) |
| 5.6.2 | Accurate developer identity and contact | App Store Connect details |

## iOS-only features worth offering

| Feature | Value for Qabza | Free Apple ID? |
|---|---|---|
| Sign in with Apple | Required by 4.8 if Google sign-in ships | No (capability) |
| Live Activity / Dynamic Island | Live capture stats during an activity (distance, area claimed) | Needs ActivityKit native target; unverified |
| HealthKit: write workouts | Activities show in Apple Health | Unverified; needs a config plugin + purpose strings |
| Home-screen widget | Territory owned, challenges | Widget builds; data sharing needs App Groups (No) |
| Haptics | Feedback when a loop closes or ground is captured | Yes |

## Status at step 29 (2026-12-03; live guidelines not re-read, reference is 3 days old)

| # | Status | Proof / note |
|---|---|---|
| 5.1.1(v) deletion | OK (Later: Apple token revoke) | `AccountActions` → `delete_account` cascades; once Sign in with Apple is on, deletion must revoke the Apple token server-side |
| 5.1.1(ii) purpose strings | OK (fixed) | `app.config.ts`: location (when in use, always, always + when in use), motion, photos, Health share; Face ID string removed |
| 5.1.1(iv) / 5.1.2(i) | OK | Rationale screens before each prompt; map browses without location; push and Always location optional |
| 2.5.4 background location | OK | `UIBackgroundModes: location` used only while recording (`expoLocationEngine.ts`) |
| HealthKit (5.1.3) | OK | Read-only, asked only when the player turns Apple Health on; no data to ads or third parties; no write string |
| 1.4.1 / 2.5.16 / 4 | OK | Vehicle checks; pushes are game events only; native tabs, swipe-back, Dynamic Type (device check in 26b-3) |
| Map attribution | OK | `QabzaMap.tsx`: Mapbox logo + attribution on, lifted above panels and the tab bar |
| 4.8 Sign in with Apple | Later | Needed once Google sign-in ships on iOS (`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`); paid account |
| Privacy manifest / labels | Later | Expo aggregates library manifests; App Store Connect labels: precise location, fitness, health (workouts), user id, name, photo |
| 1.2 UGC | Later | Names and pictures are seen by others: report / block needed before the App Store |
| 2.1 demo account | Later | Reviewer account with territory (step 31) |
