import type { ActivityType } from '@qabza/shared';

// Recorder tuning in one place (units in names). These shape what the phone records and shows live; what counts
// as captured territory is decided on the server with its own config (game-design.md §2).
export const recorderConfig = {
  /** How often the engine asks for a fix while recording. */
  locationIntervalMs: 1000,
  /** 0 = deliver every fix, even when standing still, so gaps mean "no signal" rather than "not moving". */
  locationDistanceIntervalM: 0,
  /** No new fix for this long while recording shows the "GPS lost" banner (and buzzes once). */
  gpsLostAfterMs: 15_000,
  /** Extra wait before the first fix of a run counts as lost: a cold GPS start can take this long outdoors. */
  firstFixGraceMs: 30_000,
  /** At launch, a recording activity with no fix for this long was interrupted (app or phone killed), even if the
   * engine reports running: expo-task-manager restarts a persisted task on launch. Ask to resume or finish. */
  interruptedAfterMs: 60_000,
  /** How often the live screen reads new points from SQLite and ticks the clock. */
  liveRefreshIntervalMs: 1000,
  /** Recording notification (Android) and Live Activity (iOS): distance / estimate / pace changes go out at most this
   * often (owner 2026-12-11: every 2-5 s; the clock counts by itself). iOS may hold back faster updates. */
  liveActivityMinUpdateMs: process.env.EXPO_OS === 'ios' ? 5_000 : 3_000,
  /** Live distance ignores fixes less accurate than this (bad GPS earns less, never more). */
  displayAccuracyCutoffM: 30,
  /** Live distance only grows once the player has moved this far from the last counted fix (hides standing jitter). */
  displayMinStepM: 5,
  /** Faster than this between two fixes is a GPS jump (or a vehicle): that step adds no distance. The server's
   * capture_config.max_speed_mps (step 47: 12.5 m/s on foot, so a sprint is never a jump). */
  maxPlausibleSpeedMps: { walk: 12.5, run: 12.5, hybrid: 12.5, cycle: 20 } satisfies Record<
    ActivityType,
    number
  >,
  /** On upload, a fix older than the activity's start by more than this is a stale cached location: dropped. */
  staleFixToleranceMs: 30_000,
  /** Upload retry backoff: first wait, doubling per failed attempt up to the cap. The cap is short so a phone that
   * comes back online uploads within a minute (there's no network listener; foregrounding the app also retries). */
  uploadRetryBaseMs: 2_000,
  uploadRetryMaxMs: 60_000,
  /** Pace / speed stay hidden until this much distance exists, so the first metres don't show 59:59 /km. */
  paceMinDistanceM: 50,
  /** How often the phone's motion sensor is asked for a reading while recording (Android; iOS keeps its own). */
  motionUpdateIntervalMs: 10_000,
  /** Motion readings less sure than this (0–100) are ignored: a guess never costs the player anything. */
  motionMinConfidence: 75,
  /** A reading counts for at most this long when no newer one arrives. */
  motionSampleTtlMs: 60_000,
  /** Only a vehicle stretch at least this long is split off and dropped (a bumpy bike or a lurch isn't a bus). */
  motionMinVehicleSpanMs: 60_000,
  /** Steps (step 48): the live count refreshes this often, and the save splits each running stretch into buckets
   * this long for the cadence hints. */
  stepRefreshMs: 5_000,
  stepBucketMs: 30_000,
  /** On foot, a stretch at least this long with no steps at a runner's speed (min–max, m/s) while the motion sensor
   * didn't say on foot is a slow vehicle (a rickshaw in traffic): split off and dropped like a vehicle span. Faster
   * stretches are the speed checks' job. Only when the phone counted steps for the activity at all. */
  stepFreeVehicleMinMs: 120_000,
  stepFreeVehicleMinSpeedMps: 4,
  stepFreeVehicleMaxSpeedMps: 8,
  /** "Start moving" shows when the counted fixes of the last window moved less than this. */
  stationaryWindowMs: 20_000,
  stationaryMaxMoveM: 10,
  /** A pause or a gap (gpsLostAfterMs) is bridged when the player resumes within this distance of where they stopped:
   * the server's capture_config.pause_join_distance_m (step 40), so a loop with a pause in it still closes. */
  pauseJoinDistanceM: 30,
  /** The live claim estimate: the server's capture_config.corridor_half_width_m (5.5 m, step 54: an ~11 m corridor, the
   * narrowest that never breaks on the 10 m grid; game-design.md §2), and its grid. */
  estimateCorridorHalfWidthM: 5.5,
  estimateCellSizeM: 10,
  /** Loops in the estimate (step 42): the server's capture_config.loop_close_distance_m. A loop closes where the
   * trail comes back within this of itself; trail within half of it of a loop is "on" the loop (no corridor). */
  estimateLoopCloseDistanceM: 20,
  /** Loops are searched for only after the trail comes back near ground it covered at least this much trail earlier,
   * and at most once per this many seconds of fixes, so a long activity stays cheap. */
  estimateLoopRevisitGapM: 60,
  estimateLoopCheckEveryS: 5,
  /** "Loop closed" is said once the trail is back within this of its earlier line or the player's land (or crosses it, or
   * the player pauses or finishes), later than capture's 20 m: at 20 m they are still walking up to it. */
  loopTouchDistanceM: 5,
  /** Land fences in the estimate (step 44): the server's capture_config.fence_reach_m (own cells this close to the trail
   * fence it in). The player's cells are fetched within estimateLandFetchRadiusM of where they are, again once they
   * move estimateLandRefetchM from that point (so the reach stays inside what was fetched). */
  estimateFenceReachM: 1000,
  estimateLandFetchRadiusM: 2500,
  estimateLandRefetchM: 1200,
  /** How long the "Loop closed" message stays on the recorder. */
  loopMessageMs: 5_000,
  /** A fix within its accuracy (clamped to these) of the last counted fix is standing jitter and adds no ground: the
   * server's capture_config.jitter_min_radius_m / jitter_max_radius_m (step 26b-4 item 10). */
  jitterMinRadiusM: 5,
  jitterMaxRadiusM: 15,
  /** The estimate stays 0 until the counted trail is this long: the server's capture_config.min_capture_distance_m. */
  minClaimDistanceM: 50,
  /** Finish needs a hold this long (no accidental stops mid-run). */
  holdToFinishMs: 1_200,
  /** Hold to finish ends under the finger: the save screen ignores taps this long, so the lifting finger presses nothing. */
  saveTapGuardMs: 300,
  /** The optional countdown before recording starts. */
  countdownS: 3,
} as const;
