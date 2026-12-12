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
- **Maps go through `QabzaMap`** (`features/map/QabzaMap.tsx`), with its `LiveTrailLayers.tsx` the only files allowed to
  import the map SDK (ESLint `no-restricted-imports`). Its props use plain types (`LatLng`, `Basemap`); add new map features as wrapper props.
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
- **Every user-facing string lives in `src/i18n/strings/en.ts`** (English only, owner 2026-12-10:
  Urdu's last strings are archived in `apps/mobile/archive/urdu/`, unbuilt; never add or translate Urdu strings). Components read `const t = useStrings()`; plain helpers take `t` (or `t.units`) as a parameter;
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
  `(cx, cy)`; a cell is covered when its centre is inside the area, by a loop when at least 25 % of it is. Turn any area into cells with
  `private.area_cells`, loops with `private.loop_cells` (a centre in a zone never counts), and change ownership only through `private.capture_activity` (one cell set per activity, its area
  from `private.capture_area`: loops without an outer strip + the corridor (5.5 m half-width) of trail farther than
  half the loop closing distance from any loop, tail ends linked to the loop; + what the trail encloses with the
  player's own land, `private.land_enclosure`; zones cut after), which applies one function per contest rule: `claim_unclaimed_cells`, `keep_own_cells`, `contest_cells`.
  A pause or gap joins only through `private.clean_trail` (resumed within `pause_join_distance_m`, nothing dropped as
  cheating between; upload records dropped runs in `activities.trail_cuts_ms`); the phone mirrors it in `trailJoin.ts`.
  One too-fast fix is dropped (not split on) when the next fix is a plausible step from the one before (`hops` in
  `clean_trail`; the phone holds the fix one fix in `claimEstimate.ts`).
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
  (all owners there, so losers shrink too), shaping a tile's owners together so neighbours never overlap (a closing
  never adds others' cells or space another closing reaches). Tiles must nest in the worker's lock regions. Clients read shapes only through
  `public.territories_in_view` (shapes, name, total area; bounded viewport and owner count).
- **Map viewport changes come from `onCameraChanged` + a settle timer**, not `onMapIdle` (the pulsing puck keeps the map
  from ever going idle). Mine (magenta, solid) vs others (turquoise, dashed) differ by outline pattern too, never colour alone.
  The basemap is our `qabzaNightStyle` / `qabzaDayStyle` (`qabzaMapStyle.ts`, style JSON in the repo, picked by
  scheme); app layers go under `firstLabelLayerId`. A `ShapeSource` with `onPress` swallows taps on its shapes (the
  map's `onPress` never fires), so a source listens only when its screen passes a handler for it.
- **Feature-specific rules** (history, anti-cheat, motion hints, inbox, recording notice + UI, routes, progress,
  social, feed, seasons, watch imports, Apple Health, Live Activity, notifications, iOS entitlements, sign-in,
  crash reports, profile picture) live in `.claude/FEATURE_RULES.md`: read its section before touching that feature.
- Each Realtime watcher gets its own channel topic (supabase-js reuses a subscribed channel for the same topic and
  throws on new callbacks). A watcher that lives as long as a screen survives a dropped connection: reopen it with
  backoff (`territory/keepWatching.ts`) or poll instead (`useCaptureResult`); a failed channel never comes back alone.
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
  `qabza.localPushes`, `qabza.motionAsked`, `qabza.notificationsAsked`, `qabza.backgroundAsked`, `qabza.locationAsked`,
  `qabza.minAppVersion`, `qabza.cache.*` (own data, `lib/ownCache.ts`).
- Server data loaded on focus goes through `lib/useRemote` (newest answer only, null while a new `load` runs). A failed
  load shows `LoadProblem` (offline text + Try again), never only a spinner or an error. Connection state comes only from
  `lib/network.ts` (`useReach`, `useOnline`, `onReconnect`); the player's own data kept between launches only through
  `lib/ownCache.ts` (FEATURE_RULES "Offline").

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
- **Finishing a step that players will notice** adds its lines, in plain words for players, to the running version's
  notes in `en.ts` (`appVersion.notes`) in the same PR, so its EAS Update or build brings them. A new `version` gets a
  new entry in `features/app-version/releases.ts` (FEATURE_RULES "Version numbers").

---

**Last Updated**: 2026-12-13
