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
  /** Live distance ignores fixes less accurate than this (bad GPS earns less, never more). */
  displayAccuracyCutoffM: 30,
  /** Live distance only grows once the player has moved this far from the last counted fix (hides standing jitter). */
  displayMinStepM: 5,
  /** Faster than this between two fixes is a GPS jump (or a vehicle): that step adds no distance. */
  maxPlausibleSpeedMps: { walk: 7, run: 10, cycle: 20 } satisfies Record<ActivityType, number>,
  /** On upload, a fix older than the activity's start by more than this is a stale cached location: dropped. */
  staleFixToleranceMs: 30_000,
  /** Upload retry backoff: first wait, doubling per failed attempt up to the cap. The cap is short so a phone that
   * comes back online uploads within a minute (there's no network listener; foregrounding the app also retries). */
  uploadRetryBaseMs: 2_000,
  uploadRetryMaxMs: 60_000,
  /** Pace / speed stay hidden until this much distance exists, so the first metres don't show 59:59 /km. */
  paceMinDistanceM: 50,
} as const;
