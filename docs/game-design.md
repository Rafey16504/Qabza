# QABZA game design

The plan of record for what QABZA is and how capture works. Change it only when a design decision changes, and say
so in the conversation. Open questions are listed at the end; don't build on an open question without asking.

---

## 1. Concept

QABZA (قبضہ, "possession, control") is a mobile game (iOS + Android) where you claim real-world territory by
moving through it: walking, running or cycling. **Capture depends on where you physically travel, not on the road
map.** You can run around a building, cross a park or loop an open field, anywhere GPS works.

- Brand: **QABZA**. Tagline: **Claim your city.** Secondary line: *Move. Capture. Control.*
- Store display name (preferred): **Qabza: Claim Your City**. Alternatives: Qabza: Take Control, Qabza: Territory
  Wars, Qabza: Own Your Ground.
- Launch market: Pakistan, then international.

## 2. Capture mechanics (decided)

Both mechanics run automatically on every activity. The player never picks a mode.

### Trail capture (corridor)
Travel along any path, even without closing a loop. The recorded GPS trail is **buffered** into a corridor and the
corridor becomes your territory. A 2 km straight walk captures a continuous 2 km strip (option A, chosen over
capturing separate zones with gaps).

- Corridor width (**decided, step 54, owner 2026-12-09**): **about 10 m: 5.5 m each side**, the same for every activity
  type (it was 20 m). On the 10 m grid a cell counts by its centre; a band of exactly 10 m along a grid row can fall
  between two rows of centres and claim a broken line, an 11 m band never does. A 1 km walk claims about 1.1 ha (was
  about 2). Narrower (5 m) would break into separate cells unless the grid shrank (rejected: 4× the cells). GPS error
  (3–10 m) is now as big as the half-width, so two walks down one street claim slightly different cells; nothing is
  widened to make up for it. Territory captured before step 54 keeps its width.
- Not wider by default: two people on opposite sides of a building must not overlap by accident. Reward real
  exploration, not accidental acquisition.
- Rewards exploring new places.

### Loop capture (enclosed area)
Return close to where a loop started and the **enclosed polygon** is captured.

- The backend detects closed loops anywhere in the route (not only start = end), validates the polygon (handles
  self-intersections and GPS drift) and measures its area.
- Several loops in one activity give several areas; adjoining ones merge into one territory.
- **A loop earns the area it encloses, without the corridor's padding (step 41, owner 2026-12-09)**: the trail along
  a loop earns no strip outside it. Trail that belongs to no loop (the way to and from it, spurs) keeps its full
  corridor; "belongs to a loop" = within **10 m** of it (half the loop closing distance; it was the corridor half-width
  until step 54 narrowed that), and each tail end at that edge is joined to the loop by its shortest line, so a tail's
  corridor runs right up to the loop. Any loop counts, however small (owner's call, even when its plain corridor would have been bigger).
  Laps of the same track claim the area once; GPS drift between laps only trims the loop's inner edge (it follows the
  innermost lap), never grows it. One function (`private.capture_area`) gives the area for capture and for planned
  routes; territory captured before step 41 keeps its strip.
- Rewards enclosing large areas. **No cap** on loop size or capture time (step 10, owner's call): a huge loop just
  takes the worker longer, the app shows the activity as saved meanwhile.
- **Decided (step 9)**: a loop closes where the cleaned route comes back within **20 m** of itself (or crosses
  itself). **Pauses and gaps (step 40, owner 2026-12-09)**: a pause or a signal gap is bridged with a straight line
  when the player resumes within **30 m** (`pause_join_distance_m`) of where they stopped, so a loop with a pause in it
  still closes; resumed farther away, nothing is bridged. Never bridged across fixes dropped as cheating (vehicle
  stretch, impossible step, mocked fix, phone_vehicle segment). **No minimum loop size** (`min_loop_area_m2` stays as
  a knob, 0): a loop is found when its 20 m closing band leaves a hole, and then counts with its own area only. Enclosed area is recorded per
  activity (`activities.loop_area_m2`), in whole squares like the total, so "Enclosed by loops" and "Covered in total"
  agree.
- **A loop takes every 10 m square at least 25 % inside it (Phase B device check, owner 2026-12-11)**: it was only the
  squares whose centre it encloses, which left bits of other players' land between the line walked and my border. Now
  at most a quarter of a square stays inside the line, and a claim reaches at most that far past it. Corridor and link
  squares still count by their centre; a square whose centre is in one of my privacy zones is never claimed. Land already
  captured doesn't change.
- **Closing against my own land (step 44, owner 2026-12-10)**: the land I hold within **1 km** of a new trail
  (`fence_reach_m`) fences together with that trail's area, each trail end within **30 m** of the land linked to it.
  Any area this fence encloses that neither the land nor the trail enclosed alone is claimed by the new activity at
  its time, like a loop (counted as loop area; rival cells inside are taken, most recent claim wins). This is also how
  a loop left open is finished later: the first walk's strip is my land by then, so there is no time window and any
  activity type closes against any. Fence land = cells I hold when the capture runs (a rival's take breaks the fence;
  a late-uploaded older rival walk doesn't break it after the fact), never cells the activity itself won on an earlier
  run. Privacy zones hold no land and no trail, so a zone on the fence breaks it and a zone inside is cut out. The live
  estimate mirrors it with my cells fetched around me (app open, online); planned-route projections don't use it.
- **Standing still earns nothing (step 26b-4 item 10, 2026-12-09)**: inside each cleaned piece, a fix within its
  accuracy radius (clamped to **5–15 m**, `jitter_min_radius_m` / `jitter_max_radius_m`) of the last kept fix is jitter
  and doesn't extend the trail, and an activity whose cleaned trail is shorter than **50 m** (`min_capture_distance_m`)
  captures nothing (inbox: "too short"). Joins are decided before jitter is dropped. The live estimate mirrors both; the
  live distance, drawn trail, its dot and the "Start moving" hint use the same radius (2026-12-12: indoors the S22's
  Wi-Fi / cell fixes hop 3-13 m while it lies still, which a flat 5 m step counted as ~1 km/h of walking).
- **Live estimate and loop alerts (step 42, 2026-12-09)**: while recording, the big number follows the same area rule
  (loops + tails, the player's own zones left out), still labelled an estimate. When a loop closes the phone buzzes once
  and shows "Loop closed" with its estimated area; with the screen off or another app in front, a notification (no
  place in it) that vibrates. Once per loop (laps don't repeat it); a recording option turns it off. **When it says so
  (owner, 2026-12-11)**: capture closes at 20 m, the phone waits until I'm really back: within **5 m** of my earlier line
  or my own land, across it, or when I pause or finish with the gap still open. Losing GPS never counts as stopping.

### Planned routes (decided, step 21)
- A player draws a route by tapping points on the map; each leg is a straight line, or **snapped to paths** when the
  player turns snapping on. Snapping uses the **Mapbox Directions API** (walking / cycling profile, one request per
  leg, the public token from the phone; owner's call over Map Matching and self-hosted OSRM / Valhalla). Free up to
  100k requests a month, then about $2 per 1,000; it sends Mapbox the leg's two planned points, never a recorded
  trail. It sits behind a provider-neutral `RoutingProvider`, so a self-hosted router on OSM Pakistan can replace it
  when usage nears the free tier. A leg that can't be snapped is drawn straight and the player is told.
- While drawing, the server projects the capture: the same area rule (and 50 m minimum) on the planned line against today's
  ownership (new / taken / already mine), zones left out, nothing written. Projections are honest estimates: the
  real capture depends on the GPS trail actually recorded.
- Saved routes are owner-only, cut by privacy zones like trails (at save and when a zone is added), max 200 per
  player, ≤ 50 km. Following a route draws it under the live trail and speaks
  its turns (step 50, owner: two calls per turn, ~80 m ahead (rides ~150 m) and at it; turns worked out from the line, no
  street names; "Off route" after 10 s beyond 40 m, "Back on route" on return, never how to get back; on by default with a
  mute button; music is ducked, not stopped). Directions are a hint along the player's own line.
- **Auto-built loops (step 22)**: the player sets a target distance (less / more), a start (near me or the map
  centre) and "prefer new land". The app routes 3 candidate loops (a square of waypoints on a circle through the start,
  one Directions request each, resized once if >20 % off) and offers the closest to the target, or with "prefer new
  land" the one with the most projected new + taken area within 25 % of the target. "New loop" tries other
  directions. "Near me" sends Mapbox the player's current position as the loop's start (planned points only, never a
  trail). Saved like a drawn route.
- **Shared routes: not built yet** (owner's call, step 22). When they come, a shared route is simply public: no
  per-route visibility option. How its start/end is hidden beyond privacy zones (e.g. trimming 200 m) is still open.

### GPS quality
- Low reported accuracy → **award less, never more.** Uncertain points don't widen the corridor; they are dropped or
  their segment earns nothing.
- Indoor and urban-canyon capture is **best effort**; never promise precise indoor tracking.
- Speed and jump checks reject impossible movement (vehicles, GPS teleports). A lone spike (too fast in and out) is
  dropped. **One GPS jump (Phase A review, owner 2026-12-10)**: a fix that jumps the line forward (too fast in, the
  trail goes on from it) is dropped when the next fix is a plausible step from the fix before it, so a loop with one
  such jump still closes; two jumps in a row, or a real drive, still split the trail. Dropped like a spike, so a pause
  is never joined across it. The phone's estimate mirrors it (claimEstimate.ts holds the fast fix one fix).
- **Anti-cheat (decided, step 15)**: caught fixes earn nothing and the activity is **flagged with the reason shown to
  the player**, never silently punished. Mock-location fixes (the phone's per-fix flag) are dropped at upload and the
  rest of the activity still counts (owner's call over voiding it). Vehicle speed = straight-line speed held over both
  halves of a window above a limit (plus the half window around it): on foot (walk, run, hybrid) **9.5 m/s over 60 s
  when the phone's motion sensor said on foot for every segment, else 8.5 m/s, and 7 m/s over 5 min**; cycle 13 m/s.
  One fix to the next: 12.5 m/s on foot, 20 cycling (step 47, owner 2026-12-10: a 60 s or 3 min sprint at 2 min/km and
  intervals pass; the 800 m world record is 7.9 m/s, the 2000 m 7.04). Impossible acceleration = speed over the 10 s
  before vs after a fix differing by > 2 m/s². Lone GPS spikes are not flagged. A slow rickshaw (4–6 m/s) is a runner's
  speed: the phone's vehicle hint catches it, and since step 48 so does step cadence: on foot, 2+ minutes at 4–8 m/s
  with no steps (and steps again after) while the motion sensor didn't say on foot is dropped like a vehicle stretch (never on cadence alone,
  only when the phone counted steps at all). Steps also count as on-foot evidence for the 9.5 m/s limit. The speeds are
  never tightened for it, since no honest activity may be flagged.
- **Phone motion hint (step 19)**: with the player's permission (own rationale first; saying no changes nothing), the
  phone's motion sensor marks stretches as on foot / cycling / in a vehicle. A confident vehicle stretch of at least a
  minute is dropped at upload and the activity is flagged `phone_vehicle` with the reason shown; foot / cycling are
  hints only. Raw motion readings never leave the phone.

## 3. Ownership and contests (decided, step 11)

- Players see **smooth, continuous territory** on the map.
- Internally, ownership is kept over a **fine-resolution grid of small cells**, so nobody steals an entire large
  polygon by walking one line through it. The grid is never shown as hexagons; it's bookkeeping.
- **What players see** (step 12): each owner's cells joined into one smooth shape (rounded with a 6 m closing,
  lightly simplified for the zoom). Neighbours never overlap (step 43): the rounding stops at other players' cells and
  at gaps a neighbour's rounding also reaches, so a shared border is the exact cell edge and a small patch inside
  someone else's land stays visible. Other players see shapes, display names and total area held; never cells, trails,
  activities or times. My territory has a solid outline, others' a dashed one, so colour is never the only cue.
- **Most recent claim wins.** A cell's claim is the activity that last covered it, compared by the activity's end
  time (ties go to the larger activity id). The final owner of a cell is the owner of the most recent activity that
  covered it, whatever order the server processes activities in.
- **No decay.** Territory stays owned until another player's more recent activity covers it.
- **Late uploads** (an activity uploaded after a later, overlapping one was captured) win only the cells where they
  are still the most recent claim; the rest is reported as "too late" and stays with its owner.
- Accepted trade-off: busy streets change hands often, and one big loop takes every rival cell inside it.

| Situation | Result |
|---|---|
| Unclaimed area | The player captures it |
| Your own territory | You keep it; the newer visit becomes the claim, so an older rival activity uploaded late can't take it |
| Another player's territory | Your capture takes the cells you covered if your activity ended later than their claim |
| Both overlap (late upload) | The more recent activity wins each cell; the older one's share is reported as "too late" |

### Progression (decided, step 23)

- **XP per activity** = 10 per km moved + 10 per hectare of new land + 15 per hectare taken from rivals, uncapped
  (owner's call: big loops are meant to pay). Keeping your own land earns nothing extra.
- **Daily streak bonus** (owner's call): +10 % for each consecutive earlier day with an activity, up to +50 %, days
  in Pakistan time. No reminders or "streak ending" pushes (step 28 must not add them).
- **Flagged or failed activities earn no XP**, don't count as a streak day and don't count for personal bests.
- **Levels**: reaching level L + 1 costs 100 × 1.2^(L − 1) more XP (L2 = 100, L5 = 537, L10 = 2,596), no top level.
- Everything is derived on the server from stored capture results (`public.my_progress`), so it counts past
  activities and follows re-runs. Tuning lives in `private.progress_config`.
- **Rivals**: the players you took the most area from, and who took the most from you (top 5 each): names and area only.
- **Personal bests**: most area ever held, largest single claim (new + taken), biggest loop (area).
- **Challenges** (one-off, no XP): close a first loop, set a privacy zone, add a profile picture, plan a route; done
  while true (deleting your only zone or route un-ticks it).
- **Profile picture**: private `avatars` bucket, one 512 px JPEG per player (≤ 512 KB). Since step 24 every
  signed-in player can see every picture (owner's call); only the owner can change it.


### Notifications (decided, step 28)

- **Kinds**: your territory was taken, capture ready, new badge or level (owner's call: "challenge done" = badges + level
  ups). All land in the in-app list behind the bell on the map; nothing else (no reminders, no "streak ending").
- **Pushes are opt-in per type**: all off until the player ticks a box in onboarding or turns a switch on in Account →
  Notifications; the system prompt only follows that choice.
- **Territory taken is batched**: one push covers everything taken since the last one, at most 5 a day, at least 1 hour
  apart. Every push goes out when it is due. **Quiet hours** are the player's choice (owner, 2026-12-11), off by default:
  a switch in Account → Notifications holds every push from 22:00 to 08:00 Pakistan time except capture ready (an answer
  to what the player just did). A push held for 24 h is dropped (the list keeps it).
- **No location in pushes**: names, areas, a level; capture ready carries the player's own activity id.
- Sent server-side (pg_cron + pg_net to Expo's push service, token in Vault); tuning in `private.notification_config`.
- **iPhone without APNs (owner, step 53)**: until the owner has the paid Apple Developer account, iPhone builds show the
  bell's new rows as local notifications while Qabza runs (open, recording, iOS background refresh), with the same
  types, batching and quiet hours (by the phone's clock). A closed app shows nothing until opened, and Account →
  Notifications says so. Real APNs push is planned for when the owner says the account is paid (build-plan-2).
### Social (decided, step 24)

- **Friends by invite code** (no name search): each player has one 8-character code (no 0/O/1/I/L) to share as a
  `qabza://profile/friends?code=…` link; entering it sends a request the other player accepts. Entering the code of
  someone who already asked you accepts. Either player can decline, cancel or remove. Max 200 friends + requests each.
- **Two leaderboards** (owner's call): **this week** = land gained since Monday 00:00 Pakistan time (new + taken;
  flagged or failed activities earn nothing) and **all time** = land held right now (goes down when it is taken).
  Each shows **everyone**, **friends** (you + friends) or **by place**: countries and cities ranked by their players'
  total land; tapping a place shows its players. Top 50 plus your own row. Names, pictures and areas only.
- **Places** are rough lng/lat boxes for 12 big Pakistani cities + Pakistan (`private.regions`); land counts where
  it lies. Real outlines are an owner decision for v2 (§7 q7).
- **Feed (decided, UI rework R3, owner 2026-12-03)**: the Social tab opens on a feed of finished, unflagged
  activities, newest first, by today / this week / this month / all time, searchable. **Friends** (default) = you +
  your friends; **Everyone** = those plus players who turned on "Show my activities in the public feed" (Account →
  Privacy and data, **off by default**). A row shows name, picture, type, the activity's name, the day, distance,
  moving time and land claimed; never the route, places, exact times, notes or cells.
- **Deferred (not in the MVP, owner's call)**: clubs / team colours, private games with their own ownership layer,
  shared public routes.

### Seasons, competitions and collectables (decided, step 25)

- **Rewards are non-cash only** (owner's call, §7 q12): badges and cosmetic territory skins. Taking part is free and
  automatic; there is nothing to buy, enter or win in money. Cash prizes or paid entry could count as a lottery or
  gambling in Pakistan and break store rules: revisit only with legal advice.
- **Seasons** are calendar months in Pakistan time. The season board is land gained in the month (new + taken; flagged
  or failed activities earn nothing), shown as a third leaderboard next to this week and all time. **Nothing resets**:
  the map, XP and levels carry on. The top 10 of each finished season earn the season badge (the winner a second).
- **Competitions are automatic weekly city competitions** (owner's call): every city in `private.regions` has one,
  Monday to Sunday, ranked by land gained inside the city. Everyone with land there counts (no joining); the top 3 earn
  the city podium badge (the winner a second). No club or team competitions (clubs are deferred).
- **Results are recorded once** per finished season / week, a day after it ends (late uploads still count), by a cron
  job. Placing badges can be earned again each season or week; the count is shown.
- **Badges** (12): first claim, first loop, 50 / 500 km moved, 1 ha / 25 ha held at once, level 5 / 10, city podium,
  city champion, season top 10, season champion. Milestones are derived from activities and progress, never stored.
- **Territory skins** are fill patterns (stripes, dots, chevrons, jaali, phool; plain by default), each unlocked by a
  badge, chosen on Badges and skins and **shown to every player** on the owner's land. A pattern sits over the owner's
  colour and under the outline, so mine vs others never loses its colour or outline difference.

### Watch imports (decided, step 26)

- **Health Connect (Android) and HealthKit (iOS, step 29)** behind the same `WorkoutSource` interface. No partner
  deals: direct Garmin / Strava / COROS APIs would need approval and a server.
- **Trusted HealthKit apps** (owner's call, step 29): the watch makers' apps as on Android (Apple Watch, Garmin Connect,
  Polar, Suunto, COROS, Huawei Health, Zepp, Withings) **plus Strava**, accepting that Strava can record on the phone,
  where a faked location could reach capture (the vehicle and acceleration checks still apply). Android's Health Connect
  list stays watch makers only. HealthKit read access is private (Apple never says whether reading was allowed), and it
  hands routes over with the workout, so there is no per-workout route prompt on iOS.
- **Full territory, from trusted apps only** (owner's call): imported walks, runs and rides go through
  `upload_activity` with the same zones, vehicle / acceleration checks, capture, XP, seasons and badges. Imports have no
  per-fix mock flag, so the server list of trusted watch / fitness apps (`private.trusted_import_apps`; Health Connect
  vouches for which app wrote a workout) is their mock-location check; other apps' workouts aren't added. No import flag.
  A watch fix with no accuracy is stored at `capture_config.import_unknown_accuracy_m` (10 m) so it can count.
- **Saving to Apple Health** (step 29b): opt-in, the player's own finished recordings only, with their routes (§5).
- **Only new workouts** (no backfill): those that start after the player turns the source on. Nothing is read before
  that. A workout overlapping an activity the player already has (on the phone or the server) is skipped as "already
  recorded", so nothing counts twice. Skipped workouts land in the inbox with the reason (kept on the phone only).
- Sync runs when the app comes to the front and from "Sync now"; a route Health Connect wants the player's OK for waits
  for "Sync now" (one prompt per workout). No background sync.

## 4. Architecture (decided)

No road data is needed: only GPS coordinates and a spatial geometry engine.

| Operation | PostGIS |
|---|---|
| Store GPS routes | `LineString` (geography, SRID 4326) |
| Trail territory | `ST_Buffer(route::geography, 10)` |
| Enclosed territory | `ST_MakePolygon` (+ `ST_MakeValid` / `ST_Polygonize` for self-intersecting loops) |
| Captured area | `ST_Area` (geography → m²) |
| Overlaps / contests | `ST_Intersection`, `ST_Intersects` |
| Does the route close? | Distance from a point back to an earlier point (`ST_DWithin`) |

- Database: Supabase Postgres with **PostGIS**. Capture is computed on the server from the uploaded trail; the
  client never decides what it owns. Local stack for development; cloud on the **Free plan** (Mumbai region) until
  users justify Pro ($25/mo). Free projects pause after a week of inactivity, so upgrade before public launch.
- Capture runs **asynchronously**: upload inserts a pending activity, a queue worker (jobs table + SKIP LOCKED, pg_cron;
  not pgmq, which can't order by `ended_at`) captures activities in the order they were walked with per-region
  locking, and the app hears the result over Realtime. Re-processing is idempotent.
- Map: **Mapbox** (`@rnmapbox/maps`, free to 25k MAU) behind a provider-neutral wrapper, so moving to MapLibre +
  self-hosted tiles stays cheap if MAU grows. Street coverage in Pakistani cities still to be field-checked.
- Mobile: Expo (React Native) dev build. Recording via `expo-location` (Android foreground service), every point
  written to on-device SQLite first, behind a recorder interface so a paid engine can replace it if field tests
  show dropped points. Gaps are shown to the player, never hidden.
- Offline (step 36, owner 2026-12-13): the app opens and records without internet. Only the player's own data is kept on
  the phone between launches (profile, activity list, progress, own territory shapes; cleared on sign out); boards,
  feed, inbox and other players say "offline" with Try again. Uploads retry the moment the phone is back online. Map
  tiles: no downloads, a bigger automatic cache (300 MB) so usual streets still draw.
- Sign-in (step 27): email code, Google (native account sheet) and Apple (iOS only), all as Supabase id-token
  sign-ins landing in the same onboarding. Email codes go out through custom SMTP (Gmail while testing; a domain
  sender before launch). Crash reports: Sentry (EU region). Builds and over-the-air JS updates: EAS (development /
  preview / production channels).
- Build order: `docs/build-plan.md`.

## 5. Privacy (decided, step 14)

A GPS trail reveals where someone lives, works and runs every day.

- Raw trails are private to their owner. Other players see territory shapes, never the trail or its timestamps.
- **Privacy zones**: circles of 100–1000 m (up to 5 per player) around places the player marks. Fixes inside a zone
  are dropped on the server before the trail is stored (the line is split there), capture never claims a cell whose
  centre is inside one, and adding a zone also strips stored trails and routes and releases the player's own cells
  inside it (other players' cells are untouched); saved planned routes are cut too (a route left empty is deleted). Removing a zone restores nothing (owner, step 45: kept
  strict, nothing is remembered inside a zone; the add and remove confirmations say the territory is gone for good).
  No random offset of the centre.
- Location is recorded only while an activity is running, with a visible indicator.
- **Store the minimum**: every activity keeps a simplified route (5 m tolerance, no fix times, zones cut out) for the
  history map until the account is deleted. The raw trail (fixes, times, accuracies) is deleted 30 days after the
  activity once capture is finished with it; after that the activity can't be re-captured. Moving time and distance
  are stored on the activity.
- Players can export everything stored about them (JSON through the share sheet) and delete their account.
- **Third parties (step 27)**: Google / Apple see only that the player signs in to Qabza (email + name scopes; Qabza
  keeps the email, never the name). Sentry gets crash reports only: error, stack, device model / OS, app version and
  channel, screen names and failure codes; no user, IP storage (off in the Sentry project), screenshots, console output,
  request bodies or URL queries, and every event is scrubbed of coordinates on the phone. No analytics SDK.
- **Push (step 28)**: Expo's push service, then Google FCM (Android) / Apple APNs (iOS), receive the device's push token
  and each push's text: a player name, an area, a level or "new badge", and for capture ready the player's own activity
  id. Never a location, route or place. Only players who turned a type on get pushes.
- **Health stores (steps 26, 29)**: Health Connect (Android) and Apple Health (iOS) are read on the phone only, after
  the player turns them on; nothing goes to Google or Apple. A trusted workout's route is uploaded to Qabza's server like
  a recording (same zones, retention and checks). Writing (step 29b; owner chose it, zones left out as noted): only Apple Health, only when the
  player turns on "Save my recordings to Apple Health", only their own finished Qabza recordings, with the full route as
  recorded on the phone (privacy zones are a Qabza-server rule, not applied to the player's own health store); workouts
  that came from Health are never written back, and Qabza's own saved workouts are never imported. Nothing goes to Apple's
  servers from Qabza (Health's own iCloud sync is the player's setting). Never written to Health Connect.
- **Live Activity (step 29b, iOS)**: while recording, the Lock Screen / Dynamic Island show the claim estimate (labelled),
  distance and moving time, formatted on the phone and handed to the system locally (no push): never a place or route.

## 6. Name and brand checks

- Kabza and Qabza are the same Urdu word. At least two small Google Play apps are named **Kabza**, one of them a GPS
  loop-capture game, so the concept overlaps.
- Decision: **keep QABZA**, with a distinctive logo, visual identity and domain.
- Before launch: check QABZA trademark availability in Pakistan and the target markets (store name availability is
  not enough).

## 7. Open questions

1. ~~Contest rules~~ **Decided (step 11)**: most recent claim wins (§3). Considered and rejected: strength by repeat
   visits (siege), defence window after capture.
2. ~~Decay~~ **Decided (step 11)**: no decay. Revisit if the map goes stale (strength decay or timed expiry were the
   alternatives).
3. ~~Internal grid~~ **Decided (step 8)**: no `h3` on Supabase, so a square grid of **10 m cells in EPSG:6933**
   (global equal-area metres, true scale at 30°N), keyed by integer `(cx, cy)`; a cell is covered when its centre
   lies in the captured area (by a loop: when at least 25 % of it does, §2). **Later (owner, 2026-12-11)**: exact shapes instead of squares, as a big update after
   launch (build-plan-2 step 58, "After launch"; `docs/decisions.md`); squares stay until then.
4. ~~Corridor width~~ **Decided (step 54)**: about 10 m (5.5 m each side), one width for all activity types (§2).
   Loop closure starts at 20 m with no minimum loop area (step 9, confirmed in step 41).
5. Activity types: are cycling captures weighted differently from walking and running? **Step 47 (owner,
   2026-12-10)**: a fourth type, **Hybrid**, for walk + run outings, with run's tuning and the on-foot limits (§2). The
   player still picks before starting; Apple Health saves it as a running workout.
6. Mapbox street coverage on Pakistani streets (field check); when to move to MapLibre if MAU grows.
7. ~~Social layer~~ **Decided (step 24)**: friends by invite code, weekly + all-time boards by everyone / friends /
   place (§3 Social). **Open for v2**: real city/country outlines instead of rough boxes (owner wants them before a
   v2 release); clubs and private games deferred.
8. ~~Privacy defaults~~ **Decided (step 14)**: strict zones applied retroactively, 100–1000 m, max 5; raw trails
   30 days, simplified route kept until account deletion (§5).
9. Planned routes: ~~Routing source~~ **Decided (step 21)**: Mapbox Directions behind a provider-neutral interface.
   **Step 22/24**: shared routes are not being built for the MVP (owner's call). If they come back: public, no
   per-route option, and the start/end hiding beyond privacy zones is still to decide.
10. ~~Progression~~ **Decided (step 23)**: XP from distance + new + taken land (uncapped), daily streak bonus up to
    +50 %, levels ×1.2 per level; flagged activities earn none (§3 Progression).
11. Game modes: **deferred** (step 24, owner's call: not for the MVP). Private games would need their own ownership
    layer (a separate `game_cells` table was the recommended design); clubs would share a team colour + pattern.
12. ~~Competitions~~ **Decided (step 25)**: non-cash rewards only (badges, skins), monthly seasons with no reset,
    automatic weekly city competitions, skins unlocked by badges and seen by all (§3 Seasons). Cash prizes or sponsor
    vouchers only after legal advice.
13. ~~Watch imports~~ **Decided (step 26)**: Health Connect first, full territory from trusted apps only, new
    workouts only, overlaps skipped (§3 Watch imports). Step 29: HealthKit with the same rules; Strava trusted on iOS.
14. Monetisation (step 30): whether there is a Pro tier at launch; safety and privacy features are never paid.
15. Visual identity: **decided 2026-12-01**, "Truck Art" palette (indigo, magenta, marigold, turquoise) and the
    "Compass Q" mark (`docs/redesign-prompts.md`); the owner chose dark + light following the system setting (R1).
16. Player profiles (step 37, owner 2026-12-06): tapping a player anywhere opens their profile (territories, stats,
    activities). **Open**: which of their activities others see: a per-activity public / private option (and its
    default) vs the feed's rules, and whether a public activity may ever show its route.

---

**Last Updated**: 2026-12-13
