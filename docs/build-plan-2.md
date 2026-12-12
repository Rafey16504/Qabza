# QABZA build plan 2

Fixes and features from real use (owner, 2026-12-07 to 2026-12-09) plus everything unfinished in
`docs/build-plan.md`, which now holds only the finished steps and their handoffs. One prompt per chat, one branch and
one PR per step, from the latest `main`.

Screenshots named in the prompts are in `example/build-plan-2/` (gitignored, on the owner's PC only; never commit
them, they show real streets).

## Order

| Order | Step | What | Decision first |
|---|---|---|---|
| A1 | 40 | ~~A pause or short GPS gap no longer breaks a loop (bug)~~ done | gap distance |
| A2 | 52 | ~~Android shows no recording notification (bug)~~ done | |
| A3 | 26b-4 item 10 | ~~Standing still claims land~~ done | |
| A4 | 41 | ~~A closed loop earns the loop, not the strip outside it; laps count once~~ done | loose ends |
| A5 | 54 | ~~Narrower trail corridor~~ done: ~10 m (5.5 m each side) | width |
| A6 | 42 | ~~Live number includes loops; haptic + notification when one closes~~ done | |
| A7 | 43 | ~~Territory borders overlap; stale area chip~~ done | |
| A8 | 44 | ~~Close a loop with a second activity (+ against my territory)~~ done: closes against my land | yes |
| A9 | 45 | ~~Removing a privacy zone gives the territory back~~ done: owner chose no restore, clearer warnings | yes |
| A-R | Phase A review | ~~Owner items from the Phase A device check~~ done: one GPS jump dropped, sign-out confirm, phone checks moved to B | yes |
| B1 | 46 | ~~Ask for screen-off recording once; territory on the recording map~~ done (ahead of phase A, by mistake) | |
| B2 | 53 | ~~Push notifications don't arrive~~ done (ahead of phase A, by mistake) | |
| B3 | 47 | ~~Walk + run mode; sprints aren't vehicles~~ done: Hybrid type, sprint limits | yes |
| B4 | 56 | ~~Old builds must update: a blocking "Update Qabza" screen (owner, urgent)~~ done: by hand, `version` in the DB, uploads refused | yes |
| B5 | 49, 48, 50 | ~~Pace on lock screen / notification~~ done; ~~step count~~ done: step sensor + CMPedometer, cadence hints; ~~voice directions~~ done: from the line, two calls, on by default | some |
| B6 | 57 | ~~iPhone builds on EAS (unsigned, then xtool)~~ done: `ios-unsigned` EAS profile, GitHub workflow as fallback | |
| B7 | Phase B fix | ~~The recording dot glides from fix to fix instead of jumping (iPhone + Android)~~ done: owner saw it glide (2026-12-12) | |
| B8 | Phase B fixes 2 | ~~B7 recheck~~ done; walk findings: ~~dashed closing link~~ done; hold to finish ends when full, detail stat tiles at large text (owner's look open) | yes |
| B10 | Phase B fix | iPhone voice directions on a followed route don't work (owner retest 2026-12-12; the S22 speaks every turn): fix written (no walk-while-plugged-in test: the owner can't move tethered): the Swift module now runs on the main queue, falls back to simpler audio-session options and speaks anyway, and reports a status the app logs; check on the 0.10.0 iPhone build | |
| B9 | Phase B fix | Renumber to 0.x until launch (1.9.1 → 0.9.1, new builds); version in Account opens a "What's new" list in plain words (owner, 2026-12-12) | some |
| C1 | 36 | ~~Offline use and "something is wrong" screens~~ done: own data cached, offline banner, retry on reconnect, crash screen (0.10.0) | |
| C2 | 59 | `qabza://` links (friend invites) opened from a closed app land on the map | |
| D1 | 51, 37, 39, 38 | Rival count + rivals screen; player profiles and patches; pins; area units | some |
| E1 | 32, 33, 34, 35 | INTVL study; colours; globe; free-hand routes | some |
| Any time | 26b-2, 26b-3, 26b-4 (rest) | Field test, owner-only checks, phone fixes | |
| Deferred | 30, 31, 55 | Pro tier, store release, iPhone APNs push (when the owner says the Apple account is paid) | |
| After launch | 58 | Exact territory shapes instead of 10 m squares, as a big update (owner, 2026-12-11; `docs/decisions.md`) | yes |

**Phase B device check results come later (owner, 2026-12-13)**: Phase C starts while the owner's open Phase B phone
checks wait; their results are added when the owner sends them.

**Phase by phase (owner, 2026-12-10)**: finish every step of a phase (and its device check) before starting the next
phase; the next step is always the first open row of the earliest open phase. Every finished prompt (step, device
check, review, or a numbered item inside a list step) starts with "✅ DONE ·" and its Order row is struck through
with "done", both added in the same PR that finishes it (owner, 2026-12-10).

32 is research that amends 33–36: run it before them if you want its ideas.

**Device pass per phase (owner, 2026-12-09)**: steps don't start the emulator or the phone; once a phase's last step is
merged, one device pass checks every item in that phase's "Device check" list (each step adds its items there). Capture
checks run on the emulator (`scripts/gpx_playback.py`): phone mock fixes are flagged `mocked` and dropped by design. The
S22 suits UI, notifications, permissions and the recording flow; mocking with the owner's real position is fine.

---

## Session rules (paste at the top of every step)

```
Work on QABZA step <N> from docs/build-plan-2.md. Keep this chat to that one step.
Token rules:
- Read only what the step lists, plus CLAUDE.md (already loaded). Read docs/game-design.md only in the sections
  the step touches. Don't read .claude/WORK_LOG.md (append only).
- Read the "Progress" section at the bottom of docs/build-plan-2.md first: it says what earlier steps left behind.
  docs/build-plan.md "Progress" has the history of steps 1–29b: Grep it, don't read it whole.
- Use `graphify query "<question>"` before opening many files; use Grep/Glob with narrow patterns, and read files in
  ranges, not whole.
- Don't re-explain plans back to me; act, then summarise briefly.
Workflow: Analyze -> Design -> Develop -> Test. Branch `step-<N>-<slug>` from the latest main. For a bug, write the
failing test first. Tests must pass. Run /self-review and fix every 🔴/🟡. Update the docs per CLAUDE.md rule 1, add a
WORK_LOG line, append a ≤5-line handoff to "Progress", and mark the step done ("✅ DONE ·" at the start of its
heading, its Order row struck through with "done"). Commit on the step branch (never on main), push, open a PR,
and merge it yourself once CI is green and /self-review is clean.
A step marked "decision first": stop and ask me with options (and your recommendation) before building.
No device test inside a step: add what to check on a device to the phase's "Device check" list.
A new native module or native change bumps the app `version`. A server change needs `db push` to the cloud: tell me.
Finish the chat with the ready-to-paste prompt for the next step in the "Order" table: one code block holding this
Session rules block (with <N> filled in) followed by that step's prompt, including any amendments this step made.
```

---

## Phase A: Capture correctness

### ✅ DONE · Step 40: A pause or short GPS gap no longer breaks a loop (bug)
```
Bug: I paused during a walk, resumed from the same place, walked the loop fully, and got only the corridor.
Screenshots: example/build-plan-2/paused-loop-map.png (outline closed, hollow inside) and
paused-loop-activity-detail.png (3.93 km, 7.72 ha "covered in total": about 3.93 km × 20 m, so no loop area at all).
Cause read in the code (reproduce it with a failing pgTAP test first): `private.clean_trail` starts a new piece on every
segment change (pause) and on any gap over `max_gap_s` (15 s), and loops are found one piece at a time
(`private.trail_loops` / `line_loops`), so a loop cut in two never closes.
Rule (owner): if the player resumes close to where they paused, the two pieces join and the loop counts; if they resume
farther away, nothing is bridged and it doesn't enclose. Apply the same to a short GPS dropout (screen off, signal).
- Join two consecutive pieces when the break is a pause or a time gap and the end → start distance is at most a
  `capture_config` value (propose it to me; I'd start at 30 m). Never join across a break made by anti-cheat (vehicle,
  impossible speed or jump, mocked fix, phone_vehicle).
- The same rule in the live estimate (`claimEstimate.ts` never bridges a pause today) and the drawn trail.
- Tests: loop with a pause resumed in place (closes), resumed 100 m away (doesn't), GPS gap, vehicle stretch in the
  middle (doesn't).
- Check my paused walk: its raw trail is kept for 30 days from the activity, so `private.requeue_capture` can still
  re-run it on the cloud. Ask me before re-running anything there.
- This changes a written rule ("loops never cross a pause"): update docs/game-design.md §2 and the loop lines in
  /self-review (step 41 does the same for "corridor ∪ loops").
```

### ✅ DONE · Step 52: Android shows no recording notification (bug)
```
On iPhone, a running recording shows in the notification area and on the Lock Screen (the Live Activity). On Android it
shows in neither, with the app in the background or the phone locked.
Likely cause, read in the code and not reproduced: the foreground-service notification is set
(`expoLocationEngine.ts`) and `POST_NOTIFICATIONS` is in the manifest, but the app asks for that permission only when
the player turns a push type on (`pushClient.ts`), never before recording. Android 13+ hides the notification without
it. Check on the S22 first: the app's notification permission, then the recording channel's importance and the lock
screen settings (a silent channel can be left off the lock screen).
- Ask for notification permission once in the start flow, with a one-line reason, and remember the answer (same rule as
  step 46). Refusing never blocks recording; say how to turn it on in Settings.
- The notification shows in the shade and on the lock screen, can't be mistaken for an alert (no sound), opens the
  recording screen when tapped, and is gone after Save, Discard and sign out. Check One UI on the S22.
- Step 49 adds live numbers to it; step 42's "loop closed" notification needs the same permission.
```

### ✅ DONE · Step 41: A closed loop earns the loop, not the strip outside it (decision first for loose ends)
```
I walked one loop: the loop area was 1.35 ha but the activity claimed over 2 ha. The extra is the corridor: capture is
corridor ∪ loops, and the corridor reaches 10 m either side of the line, so every loop also gets a 10 m strip outside it.
Rule (owner): when a loop closes, the area counted is the loop the player enclosed, without the padding around it.
Decide with me first: what loose ends get (the way to and from the loop, spurs). My recommendation: parts of the trail
that belong to no loop keep their 20 m corridor, so a straight run still earns; only the outer strip along a loop goes.
Also: the minimum a loop must enclose (`min_loop_area_m2` is 0; 26b-4 item 8 shows a tiny self-overlap counting).
- One place for the maths (`private.line_corridor` / `line_loops`), so capture, `project_route_capture` and the live
  estimate agree. Territory already captured stays as it is.
- Laps: running the same track many times must claim its area once. The code already does this (one set of cells per
  activity, loops unioned); prove it with a pgTAP test of several drifting laps, and check that drift doesn't grow the
  area lap by lap more than it should.
- Since 26b-4 item 10, `clean_trail` drops standing jitter (after joins) and captures nothing under 50 m
  (`min_capture_distance_m`): fixtures must walk ≥ 50 m; keep `claimEstimate.ts` mirroring jitter + minimum.
- Update docs/game-design.md §2 (tell me what changed).
```

### ✅ DONE · Step 54: Narrower trail corridor (decision first)
```
Owner (2026-12-09, from step 41): the trail corridor is 20 m (10 m each side, capture_config.corridor_half_width_m);
make it narrower, e.g. 10 m or 5 m total. Decide with me first: the width (per activity type or one for all), and
what it does with GPS accuracy (5 m total is about one 10 m cell wide: a cell counts by its centre, so a thin corridor
claims a broken line of cells unless the grid or the cell rule changes). Show me what a 1 km walk, a 1 km run along a
road and one loop with a tail would claim at 20 / 10 / 5 m (pgTAP fixtures, numbers only), then build:
- One config value (`corridor_half_width_m`); step 41's tail rule uses the same half-width ("within the half-width of
  a loop" = on the loop), so check tails still meet the loop.
- `claimEstimate.ts` reads the same width (`recorderConfig`); `project_route_capture` follows automatically.
- Territory already captured stays as it is. Update docs/game-design.md §2 and open question 4.
```

### ✅ DONE · Step 42: Live number includes loops; haptic and notification when a loop closes
```
While recording, finishing a loop doesn't change the number: it showed about 2 ha, then 4–5 ha after saving. The live
estimate (`claimEstimate.ts`) counts only the corridor. Needs steps 40 and 41 (same rules on the phone).
- Detect closed loops on the phone with the server's rules (closing distance, minimum area, pause joining) and add the
  enclosed cells to the estimate. Step 41's area rule too (`private.capture_area`): a loop earns only what it encloses,
  trail within half the loop closing distance (10 m) of a loop earns no corridor, other trail keeps its 5.5 m-half-width
  corridor and each tail end at that 10 m edge is linked to the loop by its shortest line (step 54); drifting laps count
  once (the loop follows the innermost lap). Mirror it and test it against the same fixtures. Still labelled an estimate; the server decides. Privacy zones: subtract the player's
  own zones so the number doesn't promise land they can't get.
- Cheap enough for a long activity: incremental, not recomputed from all points each second; works with the screen off
  (the background task), not only while the record screen is open.
- When a loop closes: one haptic and an on-screen message with the loop's area; with the screen off or another app open,
  a local notification (no location in it) that also vibrates. Once per loop: laps of the same track don't repeat it.
  A recording option to turn it off. Reduced motion respected.
- Tests with fixtures/gpx: closed loop, figure-eight (two loops), laps (one), no loop.
```

### ✅ DONE · Step 43: Territory borders overlap; stale area chip
```
(a) Screenshots example/build-plan-2/overlap-borders.png and overlap-patches.png: my outline and another player's cross
each other and their fills overlap. Ownership can't overlap (one owner per cell, `public.cells`), so this is drawing:
likely `private.smooth_cells` smoothing each owner's cells on its own (6 m closing radius) plus per-zoom
simplification in `territories_in_view`. Reproduce locally with two accounts, confirm the cause, then make neighbouring
territories meet without crossing (e.g. smooth a shared border once, or subtract neighbours after smoothing). Keep
payload and rebuild time close to today's (measure on the 200-player seed). Then `rebuild_all_territories`.
(b) example/build-plan-2/paused-loop-map.png shows "7,000 m² yours" while that walk claimed 7.72 ha. MapScreen
refreshes the chip only when the map comes back into view: check that's the cause and refresh it when a capture result
arrives, like the territory layer does.
```

### ✅ DONE · Step 44: Close a loop with a second activity (decision first)
```
If I stop a run a little short of closing a loop and later walk just the missing part, do I get the area? Today: no,
loops are found inside one activity only. Ask me before building. Recommendation: yes, but bounded, because with no
limit players could stitch huge areas from weeks of short walks:
- only my own activities, finished within the last 24 hours, both unflagged, raw trails still stored;
- the new activity starts or ends near the old one's open end (same distance as step 40's join) and together they close;
- the area is claimed by the closing activity, at its time (most recent claim wins as usual), once.
Questions for me: the time window, whether walk and run mix (and cycle), and how the player learns it is possible
(a "loop open: finish it within 24 h" line in the summary and on the recording map, showing the gap).
Then: server rule + pgTAP (order independence, re-runs, privacy zones, one activity closing two open ones), the live
estimate, docs/game-design.md.
Owner addition (2026-12-09): also close against my existing territory, not only an earlier trail. If a new activity
starts and ends on (or within the join distance of) land I already hold and, together with that land, fences off an
area, the area inside is enclosed and claimed by the new activity. Decide with me: whether "my territory" means cells
I hold now (so land another player took breaks the fence) or only cells from my recent activities, any limit on the
enclosed size, and whether other players' cells inside are taken (most recent claim wins) or left alone. pgTAP: fence
made of old territory + new trail encloses; a fence with a gap doesn't; taken land in the fence; zones.
Ask me what to do before implementing anything (timing and feasibility of all mentioned in this step)
```

### ✅ DONE · Step 45: Removing a privacy zone gives the territory back (decision first)
Owner (2026-12-10): no restore. Zones stay strict; only the add/remove confirmations say the loss is permanent.
```
Adding a zone over territory I had marked removes that part (wanted). Removing or moving the zone doesn't bring it back:
`private.apply_privacy_zone` deletes the cells, their capture records and the trail fixes (step 14's strict zones).
Ask me before building. Recommendation: remember only the released cells (owner-only, tied to the zone, never trail
points or routes) and give them back when the zone is removed, unless someone else has claimed them since. Say so on
the add and remove confirmations. Territory already removed before this step can't be recovered. Since step 44, cells
I hold are also fence land (private.land_enclosure): restored cells fence again; nothing else to change there.
Then: migration + pgTAP (restore, taken by another meanwhile, overlapping zones, account deletion), territory rebuild,
export, docs/game-design.md §5.
```

### ✅ DONE · Phase A device check (after its last step)
- Step 45 (app JS only): Account → Privacy zones → add a zone: the confirmation says the territory is released for good
  and removing the zone won't bring it back, with the Add button in red on iOS; remove it: the confirmation says the
  removed territory doesn't come back. Text fits without clipping at the largest font size.
- Step 40: on the emulator, record `closed-loop.gpx` at 1× as a run (as a walk, the emulator's late fixes trip walk's
  7 m/s step limit and split the trail; `scripts/device_check_gpx.py` makes the two halves), Pause about halfway, wait a minute, Resume at the
  same spot, play the rest: the summary shows loop area (not only the ~20 m corridor), the live estimate doesn't drop
  at the resume, the drawn trail is one line. Repeat resuming ~100 m further on (`adb emu geo fix`): no loop, the
  trail is two lines.
- Step 52: a fresh install of 1.4.0 on One UI (S22): the first Start asks for notifications once (not again on the next
  Start). Allowed: while recording, "Qabza is recording" shows in the shade and on the lock screen (screen off, app in
  the background), with no sound or vibration; tapping it from another tab or app opens the recorder; it is gone at the
  save screen (Pause too), after Save and after sign out mid-recording; Settings → Notifications lists a "Recording"
  channel. Refused: recording still works, no notification, the rationale doesn't return. (There is no Discard action.)
- 26b-4 item 10: on the emulator, start a walk and stand still ~2 min, sending `adb emu geo fix` positions a metre or
  two apart every second: the live estimate stays 0 m², and after Save the summary shows nothing claimed and the inbox
  says "too short". Then a short real walk (≥ 50 m, e.g. `straight-line.gpx` at 1×): the estimate turns on after ~50 m
  and the capture claims the corridor; a walk with a 2-minute wait at one spot claims no more than without it.

- Step 41: on the emulator, record `closed-loop.gpx` at 1× as a run: the summary's claimed area is about the loop's
  area (no ~10 m strip outside it on the map); a walk with a tail to the loop still shows the tail's corridor. On the
  Routes screen, a drawn square loop projects about its enclosed area, and a route under 50 m projects nothing.
- Step 54: on the emulator, record `straight-line.gpx` at 1× as a walk: the live estimate and the claimed area are about
  half of a pre-54 walk of the same length (~1.1 ha per km); the map shows one unbroken thin strip (also after zooming
  in), and older territory keeps its 20 m width. Walk `closed-loop.gpx` with a tail: the tail's strip reaches the loop.
  The game tour's corridor card says 10 m.
- Step 42 (app 1.4.0 dev build or OTA; JS only): on the emulator, record `closed-loop.gpx` at 1× as a run with the
  record screen open: when the loop closes the big number jumps to about the loop's area (≈ 28 ha), one buzz and a
  "Loop closed · ≈ … ha" chip for ~5 s; the saved result is within a few % of it. Repeat with the screen off
  (`KEYCODE_SLEEP`) and with another app in front: a "Loop closed" notification that vibrates, no place in it, tap →
  recorder. `figure-eight.gpx` as a walk: two alerts. Play the loop twice: one alert. Options → Loop alerts off: no
  buzz, chip or notification, the number still grows. With a privacy zone inside the loop, the estimate leaves it out.
  S22: notification shows on the lock screen and its channel is listed as "Loop closed". iPhone: buzz + chip; the
  notification only if notifications were already allowed (iOS isn't asked in the start flow).
- Step 43 (after `db push`; app JS only): two accounts on the emulator, the second walking along and across the first's
  territory (and a short strip through the middle of it): the map shows no crossing outlines or overlapping fills, the
  strip shows as the first player's patch, and a lone player's territory still looks rounded. After a walk, stay on
  the Capture tab: the "… yours" chip changes to the new total within ~10–20 s of the capture finishing (no tab switch).
- Step 44 (after `db push`; app JS only): on the emulator, walk three sides of a ~200 m square (east, north, west legs of
  `closed-loop.gpx`-sized steps) and save; once captured, start a second walk at the open corner and walk the missing
  side, with the record screen open: when it reaches the first walk's strip the number jumps by about the square's area
  with one buzz and "Loop closed"; the saved result is close to it and the map fills the square. Stop the second walk
  60 m short instead: no jump, only its strip. Ending ~25 m short still closes. With a privacy zone inside the square,
  the zone stays empty. With a second account first crossing one of the three sides, the fence is broken: no fill.

### Phase A device check results (emulator, 2026-12-10)
All emulator items pass, after three fixes made in the check (PR `fix/phase-a-device-check`):
- Step 45: both confirmations right and unclipped at font scale 2.0. Item 10: standing 2 min stays 0 m², nothing
  claimed, inbox `too_short`; the summary said "GPS trail was too rough" for that case, now the inbox's "too short"
  line (fixed). ~50 m turns the estimate on; a 2 min wait claims no more (3,000 vs 3,100 m² for 300 m).
- Steps 54 / 41: 1 km = 1.07 ha, one unbroken thin strip at any zoom; loop = 28.29 ha with ~400 m² over the loop area
  (no outer strip); a tail adds ~2,100 m² and its strip meets the loop; tour card says 10 m. Routes: a drawn 280 m
  square projects 7.8 ha and a 38 m route nothing (checked on the server RPC: the Draw screen froze when the PC ran out
  of memory).
- Step 40: resumed in place = one line, loop 28.2 ha, the estimate didn't drop at the resume (28.05 ha live); resumed
  100 m on = two lines, no loop.
- Step 42: run loop: estimate 28.05 vs saved 28.29 ha, one buzz; chip "Loop closed · ≈ 1.10 ha"; figure-eight: two
  alerts (screen off, then Settings in front), notification "Loop closed / About 3.04 ha enclosed…" (no place),
  vibrates, tap → recorder; laps: one alert; Loop alerts off: no buzz/chip/notice, number grows; zone inside the loop:
  24.90 ha live (= loop − zone), 25.15 ha saved.
- Step 43: neighbours meet without crossing; the chip updates ~3 s after a capture. After a dropped connection the chip
  never updated (its Realtime channel died for good): fixed, the channel now reopens with backoff
  (`territory/keepWatching.ts`).
- Step 44: closing side → +3.81 ha live and saved, one buzz; 60 m short → nothing; 25 m short with a zone inside a 400 m
  square → 12.43 live / 12.40 ha saved, zone empty; fence crossed by another player → nothing. The phone never showed a
  fence closing (its search ran once, ~35 m out, and never again): fixed, plus a flush of held-back searches at a pause.
- Step 52 (emulator, API 37 image): one rationale + system prompt when not yet allowed; "Qabza is recording" on
  channel "Recording" (default importance, no sound or vibration, public on the lock screen), tap from another app →
  recorder, gone on Pause, after Save and after sign out mid-recording.

### ✅ DONE · Phase A review (owner, before Phase B)
```
1. Decision (game rule): one GPS fix that jumps the line forward (faster than the type's max step: 7 m/s walk, 10 run)
   splits the trail on the server (private.clean_trail: the step fails step_ok, only out-and-back spikes are dropped),
   so a real loop with one such fix in it never closes; the phone mirrors it. Seen on the emulator (late fixes, a
   3 m/s "walk"); in a city a 10 m GPS jump at walking pace does the same. Options: (a) keep (strict), (b) drop the
   fast fix and keep the piece when the next step is plausible from the fix before it, (c) allow one over-speed step
   per N fixes. Recommendation: (b), with a pgTAP fixture of a loop with one jump.
2. S22 check: the Mapbox location dot and the follow camera stalled on the emulator for minutes (all screens, also
   with nothing recording; Metro logs "RNMBXCamera | Unexpected bearing: null" all the time). On a real walk on the
   S22, check that the dot and the recorder camera follow you. If not, that's a bug to fix first.
3. Question: Account → Sign out during a recording ends it and deletes it from the phone without asking. Add a
   confirmation ("You're recording. Sign out and discard it?")? Small change if yes.
4. Still owner-only from the Phase A list: Step 52 on One UI (S22: fresh install of 1.4.0+, lock screen, channel
   listed), Step 42 on the S22 (lock screen, "Loop closed" channel) and on the iPhone (buzz + chip).
5. This PC: Docker's WSL VM takes ~7 GB and the emulator ~5–7 GB of 14 GB; Docker failed once and the app froze when
   memory ran out. A cap in %USERPROFILE%\.wslconfig ([wsl2] memory=4GB) would fix it; it applies to every WSL distro
   and Docker project on the PC, so it's your call.
```

### Phase A review results (owner, 2026-12-10)
1. Owner chose (b): `clean_trail` drops one too-fast fix when the next fix is a plausible step from the one before
   (migration 31 `gps_jump`, `gps_jumps.test.sql`); two in a row still split. Phone: `claimEstimate.ts` holds the fix
   one fix (`claimEstimateLoops.test.ts`, same fixture). Needs `db push`.
2. Retested on the emulator with free memory: the Mapbox dot still stays on the first fix (map pans, recentre goes back
   to it), while Android's fused location and the recorder get every fix; Play services logs "location delivery
   blocked - too fast / too close". Not the memory. Likely the emulator's teleporting fixes, not proven: check on a real
   S22 walk (first item of the Phase B device check). If it stalls there, a fix step goes first (feed the puck from
   our own expo-location fixes).
3. Yes: Account → Sign out asks "You're recording" (Sign out and discard / Cancel) while an activity is recording or
   paused; otherwise signs out as before.
4. Not checked yet: moved to the Phase B device check.
5. Done: `%USERPROFILE%\.wslconfig` caps WSL at 4 GB; the Supabase stack needs ~2.2 GB and ran fine after
   `wsl --shutdown` + Docker restart.

## Phase B: Recording

### ✅ DONE · Step 46: Ask for screen-off recording once; territory on the recording map
```
(a) Recording with the screen off or another app open is the core of the app, but I'm asked again and again. Cause:
`useStartFlow` shows BackgroundRationale whenever background access is `undetermined`, and "Not now" leaves it that
way; nothing remembers the answer (the motion question has `readMotionAsked`). Remember every permission answer
(location, background, motion), never ask twice, and put the choice in recording options and Account with a path to
system Settings. Check on iOS and Android what the status is after each system answer ("While using" included). If it
is off, show a quiet line on the pre-start panel instead of a full screen.
(b) The recording map shows no territory. Show mine and other players' territory (same `territories_in_view` layer and
mine / others look) under the trail, also when following a route, so I can choose where to go: new land or someone
else's. Keep it readable under the trail, refetch as the player moves without draining battery or data, and keep the
last shapes when offline.
```

### ✅ DONE · Step 47: Walk + run mode; sprints aren't vehicles (decision first)
```
(a) People walk and run in one outing. Ask me: a third "Walk + run" type, or merge walk and run into one "On foot" type
with the pace deciding what is shown. (Enum value, `capture_config` row, limits as for run, XP, history filters,
routes, imports, Health / Health Connect mapping.)
(b) A very fast sprint (about 2 min/km = 8.3 m/s) can be taken for a vehicle. Today: run drops speed over 7 m/s held for
a minute and any step over 10 m/s; walk 6 and 7 m/s. So a real sprint can be dropped and flagged, more so if recorded
as a walk. Improve without letting cars through: propose new values and window lengths, and use evidence from the
phone (motion says on foot, step cadence if step 48 exists) so a fast runner passes while a rickshaw in traffic doesn't.
No honest activity may be flagged. Fixtures: 60 s and 3 min sprints, intervals, slow car. Check real trips with
`scripts/field_report.py`.
(c) Phase A review: `clean_trail` now drops one too-fast fix (`hops`) by the same max step speed (`max_speed_mps` /
recorderConfig.maxPlausibleSpeedMps); new limits move both, and gps_jumps.test.sql + claimEstimateLoops.test.ts stay green.
```

### ✅ DONE · Step 48: Step count
```
Show the number of steps: live while recording, on the save screen, summary and activity detail, and totals in
Progress. Count only during the activity (paused time excluded). Propose the source per platform first (iOS CMPedometer;
Android step counter through `modules/qabza-motion` or Health Connect) and which needs a new permission; steps must
still count with the screen off. No permission or sensor = no steps shown, never a failed recording. Cycling shows
none. Store the total on the activity (new column, upload field, export); update the privacy page's list of data.
From step 47: if a cadence source exists, propose using it as on-foot evidence in the vehicle check (upload a
per-segment "steps seen" hint like `activities.motion_on_foot`), so a slow rickshaw (4–6 m/s, no steps) is caught
while a runner passes; never drop or flag on cadence alone.
```

### ✅ DONE · Step 49: Pace on the Lock Screen and in the notification (iOS + Android)
```
Show current pace (speed for cycling) in the iOS Live Activity (Lock Screen and Dynamic Island) and in the Android
recording notification, next to the claim estimate, distance and time. I use an iPhone. Android's notification is
expo-location's foreground service with fixed text: updating it may need our own notification in a local module;
say what it costs before building. Pace hidden under `paceMinDistanceM`, "Paused" while paused, throttled like
`liveActivityMinUpdateMs`, words from en.ts, never a place. `QabzaRecordingAttributes.swift` changes in both copies.
```

### ✅ DONE · Step 50: Voice directions on a followed route (decision first)
```
When following a route (drawn, auto-built or saved), speak what to do: turn left / right, continue, loop closing,
off route, arrived. Ask me first: spoken language, how early to announce, and whether it is on by default.
- Turns for snapped routes can come from Mapbox Directions steps (stored with the route); free-hand and older routes
  need turns worked out from the line.
- Must work with the screen off and over music (duck, don't stop it); iOS needs an audio background mode that App Review
  will accept. A mute button on the recording screen, headphones or speaker, haptic as well.
- Never tell the player to cross or enter somewhere unsafe; directions are a hint. Library: `expo-speech` unless
  there's a reason not to. Tests for the instruction timing and off-route logic.
```

### ✅ DONE · Step 53: Push notifications reach the phone (Android + iOS)
```
The in-app list works, but nothing arrives in the phone's notification bar, on Android or iPhone.
Known causes:
- Android: the preview build has no FCM config (`E_REGISTRATION_FAILED` getting the Expo push token). I set up, you
  guide: Firebase project with the Android app com.qabza.app (FCM only, no Firebase SDKs), `GOOGLE_SERVICES_JSON` as an
  EAS file env var (preview + production), the FCM V1 key via `eas credentials -p android`, the Expo access token in
  Supabase Vault (`expo_push_access_token`), cloud `db push` of migration 19+. Rebuild; confirm a token in
  `push_tokens`.
- iPhone: my builds are signed with a free Apple ID and the `ios-unsigned` workflow removes the push entitlement.
  Apple push needs the paid Apple Developer Program and an APNs key. Ask me whether to pay now; until then Account →
  Notifications says plainly that this build can't receive them. (Local notifications, as in step 42, don't need it.)
UX fixes: turning a type OFF must not re-register or show the error; onboarding mustn't fail silently; don't retry and
re-error on every toggle once registration failed this session.
Then on a real build: a push of each kind from a second account (taken batched, capture ready opens the activity,
badge → Badges, level → Profile, cold start from a tapped push), quiet hours, sign out stops pushes to that phone,
uninstall removes the token (DeviceNotRegistered); the same on iPhone once APNs exists.
```

### ✅ DONE · Step 56: Old builds must update (decision first; owner, urgent, 2026-12-10)
Owner chose (2026-12-10): minimum raised by hand (script); `version` compared, kept in a DB table read through an
anon-callable RPC; iPhone without a store link shows "Install the new build" and no button; `upload_activity` refuses
builds under the minimum (QB426, retried after the update; builds that send no version are let in).
```
When I ship a build that old builds must not keep using, opening an older build shows a full screen: "Update Qabza"
+ one line on why + an Update button. For now the button closes the app; once Qabza is in the stores it opens the
Play Store / App Store page instead.
How it works: the server keeps the lowest build each platform may run; the app compares its own native build with it
on open and each time it comes back to the foreground. Below it = the blocking screen, nothing else reachable.
Ask me first, with your recommendation:
1. When the minimum rises: by hand (I run a script when a build must replace the old ones; my pick unless you see a
   reason) or automatically on every new build (any JS-only or small build then kills every older install at once).
2. What is compared: `version` (1.7.0, already bumped on every native change) or the build number (EAS
   `autoIncrement`, production only today), and where the minimum lives: a tiny table read through a public RPC (must
   work before sign-in, so `anon` gets this one call: write down why) or a JSON answer from the Cloudflare Worker.
3. iPhone: iOS has no allowed way for an app to close itself (Android: `BackHandler.exitApp()`). Options: a small
   native exit only in non-store builds, or the button says "Install the new build" and does nothing until a store
   link exists.
Rules:
- Fail open: no network, timeout or a bad answer never blocks (offline use is phase C). Remember the last minimum
  seen (`qabza.minAppVersion`, `lib/preferences.ts`) so a block already seen still holds offline.
- Never interrupt a running or paused recording: the screen waits until it is saved or discarded. Unsent activities
  stay in SQLite (a store update keeps them) and upload after updating; don't drop them.
- The store link per platform is a server value too (empty now), so going live needs no app change.
- Optional, ask me: the server also refuses `upload_activity` from builds under the minimum (the app sends its
  version), so an old build can't upload trails worked out by old rules.
- Only builds from this step on have the check: say so in the step's handoff. Reading the native version may need
  `expo-application` (new native module → bump `version`, new builds).
- Words in en.ts; the screen follows the Truck Art look, large text, reduced motion, screen reader reads it first.
  Tests: version compare (1.10.0 > 1.9.0), fail open, cached block, recording in progress waits; pgTAP for the RPC
  and grants if the minimum is in the database. A script in `scripts/` to set the minimum (and store links) per
  platform, listed in QUICK_START.
```

### Phase B device check (after its last step)
- From the Phase A review, first: on a real walk with the S22, the Mapbox dot and the recorder's follow camera keep up
  (on the emulator the dot stays on the first fix). If not, fix it before anything else.
- From Phase A, still owner-only: Step 52 on One UI (fresh install of 1.4.0+: "Qabza is recording" on the lock screen,
  "Recording" channel listed), Step 42 on the S22 (lock screen, "Loop closed" channel) and on the iPhone (buzz + chip).
- Phase A review (JS + `db push`): Account → Sign out while recording or paused asks "You're recording" (Cancel keeps
  recording; Sign out and discard ends it, no notification left); not recording → signs out at once. Emulator: a run
  of `closed-loop.gpx` with one `adb emu geo fix` ~12 m ahead mid-loop (then go on from there): the loop still closes
  live and on the server.
- Step 53 setup first (owner): Firebase project with the Android app `com.qabza.app` (FCM only); `GOOGLE_SERVICES_JSON`
  as an EAS file env var (preview + production); FCM V1 key via `npx eas-cli@latest credentials -p android`; Expo
  access token in Supabase Vault (`expo_push_access_token`); cloud `db push` of anything pending; a new 1.5.0 build
  (`prebuild --clean`). Turn a type on → a row in `push_tokens` (platform android).
- Step 53 Android (S22 + a second account on the emulator): a push of each kind arrives in the bar: taken (two takes
  within an hour → one batched push), capture ready opens the activity, badge → Badges, level → Profile; tap from a
  killed app (cold start) opens the same; quiet hours hold taken/badge/level (set `quiet_start` near now in
  `private.notification_config` for the test, then put it back); sign out → no more pushes to that phone; uninstall →
  next push's answer removes the token (DeviceNotRegistered). Account → Notifications: turning a type off shows no
  error and no prompt; on a build without FCM, the first switch on says "can't receive" once and later switches don't
  retry; onboarding with a box ticked and "Don't allow" shows the alert after joining.
- Step 53 iPhone (free xtool build, 1.5.0): Account → Notifications shows the "can't receive push" line; turn a type
  on → system prompt; with Qabza open, a take from the second account shows a banner within ~3 min; while recording
  with the screen off, the same; close Qabza, get taken, reopen → one notice; overnight note whether iOS background
  refresh ever showed one (Settings → General → Background App Refresh must be on); tapping opens the right screen.
- Step 46 (JS only; existing installs see the background question one last time): fresh install on the S22, Start →
  location "While using" → screen-off screen → Continue → Settings page, leave "Allow only while using" → back: the
  next Start goes straight to recording (no screen), with "Your phone may stop recording when the screen is off ·
  Change in settings" over Start; the link opens Qabza's location page; choose "Allow all the time" → the line is gone.
  Same with "Not now" instead. Recording options and Account → "Keep recording with the screen off" show the state and
  the button; recording with the screen off still works on "While using". Location "Don't allow": the next Start shows
  no screen but the system prompt (Android asks twice), then "Location is off… Open settings" and Start opens Settings.
  iPhone: "Allow While Using" → Continue → "Keep Only While Using" → line shows; "Allow Once" → note what the line says.
  Note each platform's status after each answer (`getBackgroundPermissionsAsync`: granted / canAskAgain).
- Step 46 map: the recorder shows my (magenta, solid) and others' (turquoise, dashed) territory under the trail and a
  followed route, the trail stays readable over both; walking/cycling refetches about once per screen of travel (not
  every ~100 m); airplane mode keeps the last shapes with no error.
- Step 47 (JS + `db push`; existing installs migrate the local database on first open, a recording in progress keeps
  its fixes): the recorder and route pickers show Walk · Run · Hybrid · Ride with the Hybrid icon (iOS mixed-cardio
  figure, Android sprint) readable at large text; a Hybrid activity records, saves as "Afternoon hybrid", uploads,
  captures, shows in history with the Hybrid filter chip, and (iPhone, Save to Health on) lands in Health as a run. A
  real sprint (or the fastest minute the owner can run) recorded as a walk raises no flag; `field_report.py` shows the
  60 s limit "9.5 (on foot)" when motion permission is on, 8.5 without.
- Step 49 (app 1.6.0, new builds: iPhone via `ios-unsigned` + xtool, Android `prebuild --clean`): iPhone Lock Screen and
  Dynamic Island (expanded) show Avg pace (Avg speed on Ride) after ~50 m, not before; pause → "Paused" in the pace
  slot, resume → pace again; it updates about every 5 s (Android 3 s), numbers fit at large text with a long time (1:00:00+) and
  4-digit distance. S22: while recording the notification reads "Recording run" + "Claim estimate … · … km · m:ss /km"
  with a counting clock; after a pause/resume the stats come back (no "Qabza is recording" left); swipe the notice
  away (Android 14) → it stays away; Ride shows km/h; nothing in it names a place.
- Step 56 (S22 + iPhone, on the first build that has the check; `python scripts/set_min_app_version.py --platform
  both --min 9.0.0 --cloud`, then `--min 0.0.0` to undo): reopen (and bring back from the background) shows only
  "Update Qabza", read out first by TalkBack/VoiceOver, fine at the largest text; "Close Qabza" closes the app on
  Android; iPhone shows "Install the new build" and no button; with `--store-url https://…` the Update button opens
  it; airplane mode with no block seen yet → app opens normally; block seen once, then airplane mode → still blocked;
  minimum raised during a recording → no screen until Save/Discard, then it appears within ~5 s; an activity saved
  while blocked stays "waiting" (not rejected) and uploads once the minimum is lowered.
- Step 48 (app 1.7.0, native change: new builds; `db push` first): with motion permission on, a walk shows "N steps"
  under the live stats and it keeps climbing with the screen off (check after 2–3 min locked); pause → walk around →
  resume: the paused steps don't count; the save screen, summary, activity detail and Progress "Steps" tile show it; a
  ride shows no steps; permission off (or on a phone without a step counter) → no steps line anywhere and the recording
  saves normally. iPhone the same (Motion & Fitness). Kill the app mid-walk, reopen: steps keep counting. A real
  rickshaw/car ride at 4–8 m/s recorded as a walk (owner, optional): `field_report.py` shows the stretch dropped as a
  vehicle; a run with intervals is never flagged.
- Step 50 (app 1.8.0, new native module + iOS "audio" background mode: new builds, `prebuild --clean`; no server
  change): follow a saved L-shaped or loop route on the S22 with music playing in another app: "On route. In … metres,
  turn …" on reaching it, then "In 80 metres, turn …" and "Turn …" at each corner (a ride: ~150 m), music drops and comes
  back (never stops), through headphones and the speaker; with the screen locked the same; walk 40+ m off for 10 s →
  "Off route", back → "Back on route. …"; a loop ends "Loop closing in 80 metres" + "Loop closed. Route complete." The
  speaker button over the map mutes at once (and the Recording options switch follows); a buzz with each direction on
  Android. Kill the app mid-route and reopen: no old directions repeated. iPhone (`ios-unsigned` build first: the Swift
  module is only compiled there): the same, with the screen off and the silent switch on; a podcast pauses and resumes.

### Phase B device check results (in progress)
- Setup (2026-12-11): cloud `db push` of migrations 32–35 done; Step 53 owner setup done (Firebase app `com.qabza.app`,
  `GOOGLE_SERVICES_JSON` EAS file var for preview + production, FCM V1 key, `expo_push_access_token` in Vault).
- Builds: iPhone `ios-unsigned` run 48636328550 succeeded (first compile of the Swift voice module), .ipa in
  `.ios-build/`; Android 1.8.0 EAS preview build 9714c72f-0726-4e08-b61d-ba58260b9c5d. GitHub Actions minutes are used
  up: PR CI needs the repo public for the run (owner flips it, private again after).
- **Passed on the S22 with 1.8.0 (2026-12-11)**: steps keep counting in the background and on the lock screen (500 on
  the first walk); Walk / Run / Hybrid / Ride shown; others' territory (turquoise, dashed) on the recorder; Pause removes
  the notification, resume brings the stats back; Sign out while recording asks "You're recording", Cancel keeps
  recording ("Sign out and discard" not tested); Step 53: token registered, "Capture ready" push arrives (first 1 min
  50 s, then under 5 s with the phone locked) and a tap from a killed app opens the activity (not tested: taken / badge /
  level pushes, quiet hours, sign out, uninstall). First walk: loop captured, 6,600 m² taken (estimate 6,200).
- **Failed on 1.8.0**: the notification's distance, estimate and pace froze while the app was in the background (only
  steps caught up). The walk's stored trail has 337 fixes with no gap over 1.2 s, so recording itself never stopped.
- **Part A fixes (1.9.0, branch `fix/phase-b-recorder`)**: dot and camera on the recorded fix; follow zoom 17.25;
  "28 m to go · Claiming starts after 50 m" instead of 0; notification and Live Activity fed by the location task, every
  ~3 s (iPhone 5 s); the notice found even when Android posts it late; Location switched off (cause: expo-location
  never asks for fixes when a task starts with it off; off → on mid-recording recovers by itself, checked on the S22)
  asked for at Start and Resume, with a banner while recording; route card and activity types at the largest text; "/km"
  beside the pace. Also found: the first tap on Save after "Hold to finish" was ignored; finish now comes as the
  finger lifts.
- **Part B decided (owner, 2026-12-11)**: (1) 20 m closing distance stays for capture, "Loop closed" only within 5 m of
  the line, on crossing it, or at pause / finish; (2) a loop takes every square at least 25% inside it (was: its centre);
  squares stay for now, exact shapes come after launch (step 58); (3) "Enclosed by loops" counted in whole squares like the total; (4) a stub within
  10 m of a loop still earns no strip; (5) Discard on the save screen with a confirmation; deleting a saved activity
  is a later step of its own.
- **Part B built (branch `fix/phase-b-capture`, migration 36)**: "Loop closed" waits for a touch within 5 m that really
  winds around the loop (`trailTouch.ts`), my land within 5 m, or a pause / finish; loops take squares ≥ 25 % inside
  them on the server, in planned routes and in the phone's estimate; a second block sharing a side is announced too.
  **Emulator (1.9.0)**: a 376 m loop in the background was announced 2–3 s after coming within 5 m of its start (it used
  to come ~20 m early); an open square closed 25 m short of my land stayed silent until Pause, then "Loop closed"; the
  estimate equalled the server both times (12,200 and 38,100 m²), and no one else's land was left inside the line;
  notification stats moved every ~3 s throughout with the app in the background.
- **Too short (owner, 2026-12-11)**: finishing under 50 m skips the save screen, says "Too short to save" and drops the
  recording.
- **Third session (2026-12-11, 1.9.0; EAS Update ed0adbfa on `preview`)**. Two S22 bugs fixed and retested there: Start
  with Location off now records after "Turn on" (8 of 8; "No, thanks" starts nothing); at the largest text the stats and
  buttons no longer break mid-word (emulator too: 1.0 / 2.0, dark + light, paused, over an hour).
  - **Step 46, fresh install on the S22: passed.** Refused twice → "Location is off" and Start opens Settings; "While
    using" → screen-off, notification and motion questions once each; the next Start records at once, with the "may stop
    recording" line over it, gone after "Allow all the time"; records with the screen off on "While using". Not run:
    "Not now" on the screen-off question.
  - **Step 56, Android: passed** (production minimum 9.0.0 for 2½ minutes, back at 0.0.0, link cleared). A recording is
    left alone, then the screen comes; largest text; Close; still blocked offline; Update opens the store; an activity
    saved while blocked waited and uploaded after (emulator, local server). Open: TalkBack, iPhone.
  - **Step 53, S22**: "land taken" and "level" pushes arrive within a minute, locked and killed (test rows, deleted
    after); a real badge earned at 03:39 was held by quiet hours and sent at 08:00; sign out removes the token and stops
    pushes; signing in again and a reinstall both register. Not run: two takes batched into one (pgTAP only).
  - Discard asks first, Save works (emulator).
- **Found in the device check; owner (2026-12-11): fix 1–5 before step 57** (branch `fix/phase-b-leftovers`, app 1.9.1,
  migration 37):
  1. A push tapped after Android killed Qabza in the background (still in recents) opens the map, not its screen. Likely cause (code read, fits both cases):
     Expo's `ReactActivityDelegateWrapper.onNewIntent` drops the intent while the app loads. Swiped away or running: fine.
     Needs native code (config plugin), so a new build.
  2. After an uninstall the token stays: Expo answers "ok" and reports `DeviceNotRegistered` only in the delivery
     receipts, which `read_push_responses` never asks for. Needs a migration. Harmless meanwhile (5 devices at most).
  3. An old "Loop closed" notice stays in the shade through later recordings. Suggested: give it a fixed identifier and
     dismiss it when a recording starts (app code only).
  4. Largest text: Start on the main map shows "St…"; paused, the recentre button covers the compass.
  5. After refusing Android's location prompt, the explanation stays up until "Not now".
- **Fixes 1–5, emulator (release build 1.9.1, 2026-12-11)**: 1 reproduced on the S22 with 1.9.0 first; fixed killed in the
  background (also after a push launch), swiped away and running, and a plain reopen still opens the map. 2 pgTAP only so
  far. 3 the notice stays until the next recording starts, then goes. 4 checked at 1.0 and 2.0, dark + light, at the S22's
  size, paused, unfinished and following a route. 5 refused on the map and in the recorder.
- **Fixes 1–5, S22 (EAS preview build dc91592e, 1.9.1; migration 37 live, 2026-12-11)**: 1 passed with simulated taps in
  every state, a real push still open; 3 passed (mocked loop, discarded); 4 passed (dark + light, paused); 5 passed (fresh
  install, map and recorder). Open: 2 (the uninstalled install's token, needs one push) and a real push tapped with the
  app killed.
- **✅ Fixes 1–5 fixed (S22, 2026-12-12, EAS Update aef0fa87)**: 1 a real "level up" push tapped in the shade after `am
  kill` in the background opened Me, not the map; 2 the two removed installs' tokens went when the receipts were read
  (~19 min after the send), the current install's token stayed.
- **Quiet hours off by default (owner, 2026-12-11; built, migration 38)**: every push goes out when it is due; a player can
  turn quiet hours on in Account → Notifications (switch: no prompt, no registration, not a push type). Taken-land batching
  (5 a day, 1 h apart) kept. Emulator (release 1.9.1): 1.0 / 2.0, dark + light; switching quiet hours on asked nothing,
  turning a type on still prompts. Cloud migration + EAS Update aef0fa87 (`preview`, 1.9.1); S22: the switch saves on
  and off. A real "level up" push (test row, deleted) arrived at 00:50, so nothing holds it by default.
- **Planned, not fixed (owner, 2026-12-12)**: `qabza://` links from a closed app → step 59 (Order C2); the mute button over
  the dot at the largest text → 26b-4 item 21.
- **Owner's walk (S22)**: dot on the trail's end; live notification with the screen off; "Loop closed" timing and on the
  lock screen (42); no one else's land left inside the track; "/km"; Save right after hold to finish; Discard on a
  second short walk over 50 m; voice directions with music (50). iPhone: everything above marked iPhone, plus Live
  Activity updates every ~5 s.
- **Step 57 (2026-12-12)**: EAS build d6c5eb20 (1.9.1, commit 36ed505; the first, 507a8419, compiled but couldn't find
  the .ipa to upload) installed on the iPhone with xtool and opens. The .ipa: `com.qabza.app` 1.9.1, the Live Activity
  inside, `preview` channel, no Apple sign-in / APNs entitlement.
- **Owner's walk + iPhone (2026-12-12, S22 1.9.1 + EAS Update aef0fa87; iPhone EAS build d6c5eb20)**: S22 passed:
  voice directions told every turn and its distance on time, with the screen off, in the background and after killing
  and reopening the app; the rest of the walk list worked. Notification and Live Activity stats kept updating on both.
  iPhone: everything tried worked except voice directions, which didn't work properly (owner tests again before any
  fix). Found, owner to decide:
  - "Loop closed" came ~10 m before the loop's start, so a player who stops there gets the whole loop but the trail
    on the activity shows a gap (a 395 m walk, 03:33). Ideas: draw the closing link the server already uses as a
    dashed line from the trail's end to the point it closed on, or (owner) stop showing the white trail.
  - Hold to finish waits for the finger to lift after the pill fills (by design since Part A: finishing under the
    finger made the next tap on Save get lost). Ideas: the label turns to "Release to finish" when full, or finish
    when full and ignore taps for ~300 ms.
  - Activity detail at the S22's text size: the stat tiles break mid-word ("DISTANC / E", "12:5 / 3 /km"); the
    recorder's fix (third session) didn't reach this screen.
  - iPhone: while recording, the dot and trail move in jumps, as if the position came every ~0.5–1 s and teleported
    ahead (owner; not seen before 1.9.0). Likely cause: since Part A (1.9.0) the dot is our own circle placed on the
    last recorded fix, read from SQLite once a second (`liveRefreshIntervalMs`), with no movement in between, where it
    used to be the map's own puck, which glides; the camera eases (`linearTo`) but the dot doesn't. iOS may also hand
    fixes over in small batches. Fix ideas: glide the dot (and the trail's last point) from fix to fix over the refresh
    interval (reduced motion: jump), and log the fix spacing on the iPhone to see whether iOS batches them.
  - **B7 built (branch `fix/ios-smooth-dot`, 1.9.1, 2026-12-12; EAS Update be91f152 on `preview` for the S22 test, final
    48e4f360 adds the jump through a catch-up of more than 5 fixes)**. Measured first: the
    server's walks of the last 3 days all have one fix a second (median 1,000 ms, 90 % under 1,080 ms), and expo-location
    on iOS hands every CoreLocation update straight to the task (no deferred batching is set), so the jumps came from
    the screen, not from batching: it read SQLite once a second and put our dot straight on the newest fix while the
    camera eased over 900 ms. The S22 jumped too (owner). Now the dot glides along the newly read fixes over 1 s, the
    same time as the camera's `linearTo` (900 → 1000 ms), and the trail's end grows with it (`LiveTrailLayers`,
    `trailGlide.ts`); reduced motion and a new line jump as before; nothing recorded or uploaded changes. A
    `[qabza-fixes]` log line (`engine/fixTiming.ts`, once a minute, counts and ms only) shows how fixes arrive.
    **S22 (mock route, 2026-12-12)**: the log shows one fix per batch, median 1.0 s apart, longest gap 2.1 s; the dot
    stayed exactly at the camera's centre in 11 screenshots taken mid-glide (it used to run ahead and wait for the
    camera); dark and light, no seam where the line joins the dot; screen off 20 s and the app in the background 15 s,
    then back: trail and dot carried on; paused, the screen goes idle (no redraws). While the dot glides the screen
    never idles, so `emu_ui.py` taps need coordinates during a recording. Open: owner's look on the iPhone (and the S22
    on a real walk); the iPhone's own `[qabza-fixes]` numbers (USB, `idevicesyslog`).
    **Owner (2026-12-12)**: "it looks the same"; merged anyway, B7 stays open. Next look: confirm the phone runs update
    48e4f360 (close and reopen twice), then compare on a real walk; if it still jumps, the iPhone's `[qabza-fixes]`
    numbers and a screen recording of the dot decide the next try.
- **B8 decided (owner, 2026-12-12)**: (a) draw the closing link dashed; (b) hold to finish ends the moment the pill
  fills, taps on the save screen ignored for ~300 ms; (c) detail stat tiles two a row, one a row at large text.
- **B8 built (branch `fix/phase-b-walk`, 1.9.1; final EAS Update 226c1787 on `preview`, after 16c5ae3a and c48c47ac)**: (a)
  `closingLinks.ts`: from each end of the trail to the nearest point within 20 m that is at least 60 m of trail back
  and leaves room for a hole in the server's band; pieces resumed within 30 m (a pause) count as one line, the join
  itself isn't drawn (a short gap can be a privacy zone's edge); on the activity map and the save screen. (b) Finishing
  under the finger brought back the swallowed tap (emulator: the first Save tap 0.5 s after lifting did nothing, the
  second saved): a Pressable removed under a finger never hears it lift. The hold is now a gesture-handler long press
  (its own `GestureHandlerRootView`), which cancels React Native's touch as it activates; the 300 ms guard stays. (c)
  `lib/tileBasis.ts`: 140 pt basis (100 fitted three tiles at normal text on a 360 pt phone: the S22 was at font scale
  1.0), whole row from 1.3.
  **Emulator (release build, local stack)**: a square run stopping 10 m short: dashed link on the save screen and the
  activity, server "Loops enclosed 1.65 ha" (estimate 1.63); tiles two a row at 1.0 light, one a row at 2.0 dark, no
  word broken; hold 2 s + one Save tap 0.5 s after lifting: saved; hold 1.5 s + tap 0.2 s after: saved; let go at
  0.6 s: stays paused. **S22 (c48c47ac)**: the 03:33 walk's tiles two a row ("DISTANCE", "12:53 /km" whole); its link
  now runs from the end of the 8 m piece after the pause back to the start (~5 m; the first update drew it across that
  piece, so the pause join was added); mock run, hold 2 s, then one tap 0.5 s later: taken (Resume), then discarded.
  Self-review: the gesture root's default `flex: 1` could collapse the hold button where the buttons stack; fixed
  (226c1787) and checked on the S22 at font scale 2.0: full size above Resume, the hold finishes ("Too short to save").
  Open: owner's look on both phones (iPhone: the long press is new there), and B7 (the dot) on a real walk.
- **Version in settings + 0.x numbering (owner, 2026-12-12; B9, the step after B8)**: the app isn't launched, so it is
  numbered 0.x until launch, which will be 1.0.0. Renumber `version` in `app.config.ts` 1.9.1 → 0.9.1 (each 1.x
  so far maps to 0.x: 1.8.0 = 0.8.0, 1.9.0 = 0.9.0; history entries keep their old numbers) and `apps/mobile/package.json`
  to match. `runtimeVersion` follows `version`, so phones on 1.9.1 get no EAS Update made for 0.9.1: B9 ships with a new
  build for both phones (Android EAS preview, iPhone `ios-unsigned` + xtool), and older 1.x builds are left behind. Check
  step 56's minimum versions (`version` rows in the DB, local + cloud, preview + production) still let 0.9.1 in, and
  that nothing compares versions assuming 1.x (`minAppVersion`, tests, docs). Then Account shows the version, e.g.
  "Version 0.9.1", plus the EAS Update it runs (short id, or "built in" for the embedded bundle), so a phone check can
  confirm an update without USB (`expo-application` / `expo-updates` constants). Selectable text, large text checked.
  **"What's new" (owner, 2026-12-12)**: the version row opens an "App version" screen listing every release and update,
  newest first, the one running marked; each opens its notes: what was added or improved, in plain words for players
  (no step numbers, file names or tech terms; e.g. "Your trail now shows where a loop closed"). Notes ship inside the
  app (one typed list, text in `en.ts`), so each EAS Update brings its own entry; keeping them current becomes part of
  the end-of-step work. Start the list with the player-facing changes of 0.8.0, 0.9.0 and 0.9.1 (from the work log).
  Decide first: one entry per EAS Update or one per version (updates folded in); whether a first open after an update
  points at the new entry (a quiet dot on Account, never a pop-up).
- **B9 decided (owner, 2026-12-12)**: one "What's new" entry per version (updates fold into it), no dot after an
  update. B7 and B8 not yet checked by the owner: both stay open.
- **B9 built (branch `fix/b9-version`, 0.9.1; Android EAS preview build bb8cdef9)**: `version` 0.9.1 in `app.config.ts`,
  `apps/mobile/package.json` and its lockfile entry. Step 56 minimums are 0.0.0 for both platforms, local and cloud (one
  cloud project serves preview and production), so 0.9.1 gets in; nothing compares versions assuming 1.x (only the
  `set_min_app_version.py` examples said 1.7.0, now 0.9.1). Account's last row: "APP VERSION · Version 0.9.1 · As installed,
  no updates yet" (an update shows "Update" + its group id's first 8 characters); it opens "App version": the same two
  lines selectable, then 0.9.1, 0.9.0, 0.8.0 with dates, the running one marked "On this phone" and open, each card
  opening and closing its notes (`features/app-version`, notes in `en.ts`). Tests: release list matches the config
  version, stays 0.x, newest first, notes for every version in plain words; bundle labels.
  **S22 (preview build 0.9.1, installed over USB with data kept, 2026-12-13)**: still signed in; map, territory chip,
  Feed, Me and Activities load from the cloud. Account row and App version screen in dark and light at font scale 1.0
  and 2.0: nothing clipped or broken, cards open and close, long press selects "Version 0.9.1" (Copy). A recording
  starts (fix, territory, stats), pauses, hold to finish ends it ("Too short to save"), the notice goes. iPhone build
  (`ios-unsigned` + xtool) not started: waits for the owner. Open: owner's look on both phones; an EAS Update on 0.9.1
  to confirm the row shows its id.
- **Owner (2026-12-12)**: B7: the recording dot glides (done). B8: the dashed closing link shows (done); hold to finish and
  the stat tiles at large text not reported yet. iPhone voice directions retested: still not working, while the S22
  speaks every turn (B10). The JS side (`routeVoice.ts`) is shared and works on the S22, so the suspect is the iPhone's
  speech / audio session (`QabzaVoiceModule.swift`): if `setActive(true)` throws, it returns silently with no log. Next:
  the owner's exact symptom (silent, only with the screen on, cut off, music stops?) and `idevicesyslog` during a test.
  Owner: no voice at all, and a tethered walk isn't possible. So B10 was fixed in the Swift instead (no silent
  failure path left, see FEATURE_RULES "Voice directions"); it ships in the 0.10.0 iPhone build. If that build is still
  silent, the app's `Voice audio session` / `Voice directions unavailable` warnings say which part failed.
- **Still open in this check**: B10 iPhone voice directions; Step 56 on the iPhone and with TalkBack;
  iPhone "taken" push from a second account (open, screen-off while recording, reopen after closing, tap).

### ✅ DONE · Step 57: iPhone builds on EAS, not GitHub Actions (owner, 2026-12-11; after the Phase B device check)
GitHub's macOS minutes ran out (each `ios-unsigned` run cost ~250–370 of 3,000). Build the same unsigned .ipa on EAS
(free plan: 15 iOS builds a month): an `ios-unsigned` profile in `eas.json` with `withoutCredentials: true` and a custom
build (`.eas/build/ios-unsigned.yml`: install, prebuild, `xcodebuild` with code signing off, zip `Payload/` into an .ipa,
upload it as the artifact), env from the EAS preview environment. xtool signs and installs as before. One test build;
`/ios-install` and `.claude/QUICK_START.md` name the EAS command first, the GitHub workflow stays as the fallback (repo
public for the run). No app code change.

## Phase C: Offline and failure screens

### ✅ DONE · Step 36: Works offline, saves when back online
```
Recording already works without internet (fixes go to SQLite, uploads queue). Make the whole app usable offline:
(a) opening the app with no connection must not end at the "account error" screen: keep the last profile on the
phone and treat network failures as "offline", not as a profile error; (b) the Capture map and Start work offline
(Mapbox offline cache for the area around the player; recording never waits for the network); (c) a clear "Offline:
your activity will be saved when you're back online" state on the save screen and summary, and an offline banner;
(d) the upload queue retries on reconnect (NetInfo) instead of only on backoff; (e) every screen that loads server
data shows a cached copy or an offline state instead of spinning. Test in airplane mode on the phone.
```

Added to step 36 (owner, 2026-12-08):
```
- Tell me first what works without internet, then build it. Expected: yes, the app can open offline (the session is on
  the phone), show the last data and record with GPS; only uploads, other players' fresh territory, boards and sign-in
  need a connection.
- When something isn't working, say so at once: a clear screen or banner for no internet, server unreachable, location
  off (26b-4 item 2) and a crash (26b-4 item 19), each with what still works and a Retry. Don't block the app behind a
  "you need internet" screen unless the action really needs it (first sign-in).
```

Decided for step 36 (owner, 2026-12-13; checked first: today an offline open ends at "account error" because
`AuthProvider` treats a failed profile load as `profileError`; `useRemote` keeps nothing between launches; uploads retry
only on backoff and on foreground; no NetInfo, no offline banner, no crash screen; recording and the queue already work):
```
- Map: no downloads; raise Mapbox's automatic tile cache so places the player usually walks stay available offline.
- Cached data: only the player's own (profile, own territory, activity list, progress) kept on the phone between
  launches; boards, feed, inbox, badges and other players show an "Offline" state with Retry.
- Reconnect: expo-network (state + change listener) retries the upload queue and drives the offline banner. Native
  module: version 0.10.0, new builds for both phones.
```

### Step 59: Links opened from a closed app land on the map (found in the Phase B device check; owner, 2026-12-12: plan it)
A `qabza://` link that starts Qabza from fully closed (or killed in the background, still in recents) opens the map, not
its screen; with the app running it works (1.9.0 and 1.9.1). Friend invite links (`qabza://profile/friends?code=…`) are
the ones players will use, so check them first. Find where the link is lost (Expo Router's initial URL vs. the session
gate's redirect while the profile loads, or the same `onNewIntent` drop `withHeldIntent` fixed for pushes), keep it
until the app is signed in and ready, then open it; a signed-out player gets it after signing in. Test on a release
build (fully closed, killed in recents, running, signed out) on the emulator and the S22. Likely native (a new build).

### Phase C device check (after its last step)
Step 36 (0.10.0: new builds for both phones; S22 + iPhone, airplane mode unless noted):
1. Signed in, airplane mode, swipe Qabza away, open it: the Capture map opens (no "account error", no sign-in), the
   offline line shows in the top bar, your territory and familiar streets draw, Me shows your activities and progress
   with "Offline: showing what was saved on this phone". Do it again more than an hour after the last online use (the
   sign-in token has expired by then): still signed in.
2. Record offline: Start works with no wait, Save shows "Offline: your activity will be saved when you're back online",
   the summary says the same. Turn airplane mode off with Qabza open: the activity uploads within seconds (no waiting
   for backoff), the summary turns to "Saved." and the territory follows.
3. Offline, open Social (boards, feed, friends), inbox, badges, competitions, notifications: each says "You're offline"
   with Try again, nothing spins forever; back online, Try again loads them.
4. Server unreachable (online, but the API blocked, e.g. a wrong DNS or a network that blocks the Worker): the top bar
   says "Can't reach Qabza right now…"; it goes away once a request gets through.
5. Preview build, Account → "Send a test crash report": the "Something went wrong" screen shows (not a grey screen),
   Restart reopens Qabza, and the crash is in Sentry. With a recording running, Restart brings the recording back.
6. Fresh install, sign in online, then go offline and reopen: works. Fresh install with no copy, offline after sign in:
   the "You're offline" account screen with Try again (not "Couldn't load your account").

## Phase D: Players

### Step 51: Rival count and a rivals screen (decision first for what it shows)
```
Bug: someone I took land from who also took land from me counts as two rivals. `LevelHero` shows `rivals.length`, and
`private.my_rivals` returns a row per direction (top 5 each way, so the number also stops at 10). One player is one
rival however many times land changed hands: count distinct players on the server, with a test.
Then the rival count in the Me tab is tappable: a screen listing every rival (paged), each with what they took from me
and what I took from them. Tapping one shows those areas on the map. Ask me first: current ownership only or the
history, and whether to show a day (no activities, routes or exact times, which would show where someone usually is).
Share the patch work with steps 37 and 39. Each rival opens their player profile once step 37 exists.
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

Added to step 37 (owner, 2026-12-07):
```
- Every player is tappable: leaderboards, friends, rivals, feed, territory card.
- The profile shows their activities and territories, with a button that takes the map to their territory: the largest
  patch (or the place where they hold the most).
- I want their activities visible there. Decide with me which ones and who sees them before building (see above).
- Tapping "X took your land" in the bell (and its push) should show that activity (owner, 2026-12-11; today the row opens
  nothing, the other rows open their screen). It is another player's activity, so it follows the same decision. An option
  that shares nothing new: the map on the squares they took from me (`private.activity_captures`, outcome `taken`,
  `from_owner_id` = me), with who, how much and the day.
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

## Phase E: Owner ideas (release + pricing stay on hold)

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

## Phase F: Device testing and phone fixes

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

### Step 26b-3: Owner-only checks still open (emulator part done 2026-12-03)
```
Check on the real devices; fix what fails.
From step 27 (sign-in screen): Google button + "Or use your email" divider in dark/light at 1× and 2× text, the
account picker, cancel (no error), a Google account outside the consent screen's test users (error sentence), sign-in
→ onboarding → tabs, sign out then Google again (picker shows); email code arrives from the Gmail sender as 6 digits.
Sentry: one forced crash in a preview build reaches the EU project with a readable stack and no coordinates.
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
3. ✅ DONE · Push notifications: moved to step 53.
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
   (≥ the minimum loop area), in `project_route_capture` / save_route's `loop_closed`. (Step 41: the owner chose that
   any loop counts with its own area and no outer strip, so a found loop now always changes the projection; recheck
   whether this route still shows a spurious loop after step 54.)
9. Toggle rows (`ToggleRow`, "Snap to paths", Routes' "My routes" / "Territory"): tapping the label does nothing, only
   the small switch toggles. Make the whole row the touch target (one accessible switch).
10. ✅ DONE · **Standing still claims land (game-breaking)**: a 1:41 recording without moving (distance 0 m) was captured as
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
20. Disk IO was being used a lot in supabase. Make sure something like that never happens again, not just with the disk io but with other things as     well.
21. Largest text, paused, following a route: the mute button can sit over the player's dot (Phase B device check; owner,
    2026-12-12: plan it). Keep the dot clear: pad the camera by the button, or move the button into the panel.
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
Push delivery: moved to step 53 (do it first if still open).
The Play Health Connect declaration lists exercise routes.
```

### Step 55: iPhone push through APNs (start when the owner says the Apple account is paid; owner, 2026-12-10)
```
Step 53 left iPhone builds on a local fallback (`pushDelivery` = 'local': the phone shows the bell's rows itself while
Qabza runs). With the paid Apple Developer Program: create an APNs key (Apple Developer → Keys, Apple Push
Notifications service) and upload it with `cd apps/mobile && npx eas-cli@latest credentials -p ios` (or let EAS make
it); set `EXPO_PUBLIC_IOS_PUSH=apns` for the signed iOS build (EAS env + apps/mobile/.env); build signed with the paid
team (EAS Build or a signed workflow), keeping `aps-environment` (the `ios-unsigned` workflow strips it and pins the
flag blank: keep that workflow as is for free-ID builds, or give it a paid-signing input). Then `refreshPushToken`
registers an `ios` token and the server pushes as on Android; the local runner, its background task and the
"can't receive push" line switch off by themselves (all keyed on `pushDelivery`). Check on the iPhone: each kind from a
second account, taps open the right screen (also cold start), quiet hours, sign out stops pushes, uninstall →
DeviceNotRegistered removes the token. Decide then whether to drop the local fallback code or keep it for free builds.
```

## After launch (not part of any phase; owner, 2026-12-13)

Big changes the owner moved past launch (`docs/decisions.md`). They are never "the next step": start one only when the
owner says so.

### Step 58: Exact territory shapes instead of squares (owner, 2026-12-11: after launch, as a big update)
Ownership is kept on 10 m squares, so borders run in steps beside the line walked. Replace it with the real outlines: each
capture stores its area (clipped to the 1 km tiles), a newer claim is cut out of older ones (`ST_Difference`), and the
map draws those. Decide first (design pass with numbers, before any code): how claims stay independent of processing
order (late uploads), slivers between neighbours (snap + minimum width), cost on a busy street with thousands of
claims, areas for every board / badge that counts squares today, privacy zones and land fences, the phone's estimate,
and turning existing squares into shapes. Alternative to weigh: 5 m squares (4× the rows, borders within ~2.5 m).

---

## Progress

One ≤5-line handoff per finished step, newest last: what exists now, anything left undone, gotchas.

- Plan 2 (2026-12-09): written from the owner's real-use notes. Carried over: push fails on the preview build (26b-4
  item 3), step 31's Play Health Connect declaration must list exercise routes, cloud Disk IO fix is in (migration 24).
- Step 40 (2026-12-09): `clean_trail` joins a pause/gap resumed within `capture_config.pause_join_distance_m` (30 m),
  never across motion/step drops or upload cuts (`activities.trail_cuts_ms`, new; pre-step-40 rows with mock or
  phone_vehicle flags never join). Phone mirror: `trailJoin.ts` (estimate + drawn trail). Migration 25 needs `db push`;
  then the owner's paused walk can be re-run with `private.requeue_capture` (ask first). Step 44 got an owner addition:
  close a loop against existing territory.
- Step 52 (2026-12-09): cause from the code: notification permission never asked before recording, and expo-location's
  channel is silent (IMPORTANCE_LOW, private on the lock screen) with a plain launch intent. Now: rationale once in the
  start flow (Android, `qabza.notificationsAsked`); `modules/qabza-recording-notice` re-posts the service notification on
  channel `qabza-recording` (no sound, lock screen public, tap → `qabza://record`). App 1.4.0: needs `prebuild --clean`
  + a new build; no server change. Step 49 should update the notice through `recordingNotice.ts`.
- 26b-4 item 10 (2026-12-09): `clean_trail` drops standing jitter inside each piece after step 40's joins
  (`private.jitter_kept`: fix within its accuracy, clamped 5–15 m, of the last kept one) and returns nothing under
  `capture_config.min_capture_distance_m` (50 m) → inbox `too_short` (existing reason, no new enum). Phone mirror in
  `claimEstimate.ts`. Migration 26 needs `db push`; older pgTAP fixtures were lengthened past 50 m. JS-only on the app.
- Step 41 (2026-12-09): capture area = `private.capture_area(lines, loops, half-width)`: loops (any size, no outer strip)
  + corridor of trail farther than the half-width from any loop; zones cut after. Used by `capture_cells` (through
  `trail_capture`, one `clean_trail` run) and `project_route_capture` (which now also projects nothing under 50 m).
  Drifting laps: loop = innermost lap. Migration 27 needs `db push`; old territory unchanged. App unchanged (the
  estimate is corridor-only until step 42, amended). New step 54: narrower corridor (decision first).
- Step 54 (2026-12-09): owner chose ~10 m, one width for all: `corridor_half_width_m` = 5.5 (exactly 5 broke along grid
  rows). "On a loop" is now its own distance, `loop_close_distance_m / 2` (10 m, new `capture_area` arg), else drifting
  laps grew a ring; tail ends at that edge get a shortest-line link to the loop. Phone estimate 5.5; tour text 10 m.
  Migration 28 needs `db push`; old territory unchanged. Leaderboard / contest tests now walk off the grid rows.
- Step 42 (2026-12-09): the estimate mirrors capture_area on the phone's grid (`loopDetect.ts`: band holes; tails off
  any loop + links; own zones out), within ~6 % of the server on fixtures/gpx; 3 h of laps cost 0.4 s. `liveClaim.ts`
  is the one estimate per runtime, fed by the recorder sink (screen off) and the screen; first read in a runtime only
  catches up (no repeat alerts after a restart). Alerts: haptic + `LoopClosedChip`, else `showLoopNotice` (local,
  channel `qabza-loops`); `loopAlerts` option. JS only, no server change. iOS isn't asked for notification permission.
- Step 43 (2026-12-10): cause confirmed: each owner's 6 m closing ran alone (filled neighbours' staircase corners, hid
  their <12 m patches). `rebuild_territory_tiles` now shapes a tile's owners together: closed − (contested ∪ all cells)
  + own cells. 200-player seed: overlap 268,222 m² → 0, rebuild 17.6 → 18.3 s, stored 3.3 → 3.0 MB, payload z15/z17
  slightly smaller, z13 +29% (exact staircase borders). Migration 29 needs `db push` (it rebuilds all territory). Chip:
  `useOwnCaptures` hook (shared with `useTerritories`) refreshes the stats when a capture finishes.
- Step 46 (2026-12-10): every start question writes a `qabza.*Asked` flag on either answer (new: background,
  location) and never returns; after that a short access is one quiet line over Start (`recordingAccess.ts`), and
  Recording options + Account → screen-off guide (now on iOS too) show it with a path to Settings. Recorder draws
  territory under the trail via `useTerritories(viewport, recordPrefetchShare)` (fetch grown 0.5 per side at zoom ≥ 14).
  JS only, no server change; existing installs see the background question once more (no flag yet).
- Step 53 (2026-12-10): Android needs only the owner's FCM setup (app.config already reads `GOOGLE_SERVICES_JSON`). UX:
  only a switch turned on prompts/registers (`turnedOn`, else `kept`), a failed token isn't retried in the session,
  onboarding alerts on a refused/failed choice. iPhone (owner: no paid account yet) = local fallback: `localPushes.ts` +
  `localPushRunner.ts` (+ `expo-background-task`), off when `EXPO_PUBLIC_IOS_PUSH=apns`. APNs planned as step 55. App
  1.5.0 (new native module): `prebuild --clean` + new builds; no server change.
- Step 44 (2026-12-10, owner: land fence only): `private.land_enclosure` (called by `trail_capture`): my cells within
  `capture_config.fence_reach_m` (1 km) of the trail, minus cells this activity won before (re-runs stable) + trail area +
  ≤30 m links from piece ends = fence; its new holes (not holes of land or trail alone) are claimed, count as loop area.
  Worker locks/defers over the reach too. Phone: `landFence.ts` + `my_cells_near` RPC (`useLiveClaimLand`, app open
  only). `claimGrid.project` is now the exact ellipsoidal EPSG:6933 (it was spherical, ~0.4% off: server cell keys missed).
  Migration 30 needs `db push`; JS only on the app. No 24 h trail-to-trail rule (the old trail is land by then).
- Step 45 (2026-12-10, owner: no restore): zones stay strict (step 14), nothing is remembered inside a zone. Only text
  changed: add/remove confirmations say the territory is gone for good (en + ur), Add zone is a destructive button.
  No migration, no server change, JS only. This closes Phase A's steps: the Phase A device check is next.
- Phase A device check (2026-12-10, emulator): every emulator item passes. Fixed on the way: the phone's land fence
  (step 44) never closed live, held-back loop searches are flushed at a pause (`ClaimEstimator.flush`), the map chip's
  Realtime channel reopens after a dropped connection (`keepWatching.ts`), the summary says "too short" like the inbox.
  JS only, no server change. `scripts/device_check_gpx.py` makes the emulator routes. Next: "Phase A review" (owner).
- Phase A review (2026-12-10): owner chose (b): migration 31 `gps_jump` (`hops` in `clean_trail`) + phone mirror in
  `claimEstimate.ts` (held fix, `plausibleStep` in trailJoin.ts); needs `db push`. Sign out asks while recording/paused
  (`hasUnfinishedActivity`). The emulator's Mapbox dot stalls even with free memory: S22 walk check heads the Phase B
  device check. `.wslconfig` caps WSL at 4 GB. Local pgTAP: seasons/social/contest/borders fail on leftover local data
  (same before this change; CI clean). Next: step 47.
- Step 47 (2026-12-10, owner: third type "Hybrid", proposed limits + motion evidence): migrations 32 (`hybrid` enum,
  alone) + 33 (`sprint_limits`: on-foot step 12.5 m/s, 60 s 8.5 / 9.5 with `activities.motion_on_foot`, 5 min 7 m/s;
  hybrid = run's row). Phone: `maxPlausibleSpeedMps` 12.5, SQLite migration 7 copies `activities` with FKs off
  (`tableCopies`). Needs `db push`; JS only (no version bump). Slow rickshaws stay the motion hint's job (step 48
  amended: cadence as evidence). Local pgTAP: notifications also fails on leftover local data (CI clean).
- Step 49 (2026-12-10): no new module: step 52's `qabza-recording-notice` got `update` (latest notice wins, chronometer,
  never re-posts a hidden one), driven by `useLiveActivity` on Android via `recordingNotice.ts`. Pace = the recorder's
  average (`pace` in the Live Activity content, `paceLabel` in the attributes, both Swift copies). Android has no notice
  while paused (pausing stops the service). App 1.6.0 (native change): new builds; no server change.
- Step 56 (2026-12-10, owner: by hand, `version`, DB + anon RPC, iPhone text only, uploads refused): migration 34
  (`private.app_min_versions`, `public.app_min_version` for anon, `upload_activity` + `app_platform`/`app_version` →
  QB426, retried by both queues). App: `features/app-update` (`UpdateGate` at the root, `qabza.minAppVersion`, waits for a
  recording). Needs `db push`. JS only (config `version` = native, so no expo-application, no bump): only builds/updates
  from this step on have the check; older installs never block. Set it with `scripts/set_min_app_version.py --cloud`.
- Step 48 (2026-12-10, owner: step sensor, cadence + weak motion): `qabza-motion` counts steps (Android StepListener →
  StepStore, iOS CMPedometer, same permission); `stepHints.ts` turns 30 s buckets into foot / vehicle spans saved with the
  motion spans, so the server needed no new anti-cheat logic, only `activities.steps` (migration 35, `db push`). App 1.7.0
  (native): new builds. Urdu is archived (PR #78, owner: English only): never edit Urdu strings. Local pgTAP: the same
  leftover-data failures (seasons/social/contest/borders/notifications), CI clean.
- Step 50 (2026-12-11, owner: all four recommendations): `features/routes/voice` (turns from the line, `routeGuide`
  pure + tested, `routeVoice` fed by the location task like `liveClaim`); speech via new `modules/qabza-voice` (ducks,
  not expo-speech: it leaves audio focus/session alone). App 1.8.0 (native + `withVoiceAudioMode`): new builds; no
  server change. Swift only compiles on the `ios-unsigned` run. This closes Phase B's steps: the Phase B device check is next.
- Step 36 (2026-12-13): `lib/network.ts` (expo-network + the Supabase fetch: online / offline / serverDown,
  `onReconnect` retries uploads + watch imports, reloads own data), `OfflineBanner` in `TopBar`, `LoadProblem` on every
  server screen, own data in `lib/ownCache.ts` (profile, activities, stats, progress, own territory; cleared on sign out),
  offline launch keeps the stored session, crash screen (`features/crash`), Mapbox disk quota 300 MB. App 0.10.0 (native:
  expo-network): new builds; no server change. Phone checks in "Phase C device check". Next: step 59.

---

**Last Updated**: 2026-12-13
