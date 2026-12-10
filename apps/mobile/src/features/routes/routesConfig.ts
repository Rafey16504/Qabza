import type { ActivityType } from '@qabza/shared';

/** Planned-route tuning for the app (the server's limits live in private.route_config and @qabza/shared). */
export const routesConfig = {
  /** A snap request slower than this draws a straight leg instead. */
  snapTimeoutMs: 8000,
  /** The projected capture refreshes once the drawing has been still this long. */
  projectionDebounceMs: 700,
} as const;

/** Voice directions on a followed route (step 50, owner: two calls per turn, on while following, off-route + back). */
export const voiceConfig = {
  /** The first call, "In 80 metres, turn left". Rides move faster, so earlier. */
  earlyM: { walk: 80, run: 80, hybrid: 80, cycle: 150 } satisfies Record<ActivityType, number>,
  /** The second call, "Turn left", this close to the turn (or just past it). */
  nowM: { walk: 15, run: 20, hybrid: 20, cycle: 30 } satisfies Record<ActivityType, number>,
  /** The first call is skipped when it would come this soon before the second (a short leg gets one call). */
  minCallGapM: 20,
  /** A turn this soon after the one being called joins it: "Turn left, then turn right". */
  thenWithinM: 40,
  /** After a turn, the next call is this many early distances away or more: "…, then continue for 600 metres". */
  continueAfterEarlyShares: 2,
  /** Farther than this from the route for `offRouteAfterMs` → "Off route". */
  offRouteM: 40,
  offRouteAfterMs: 10_000,
  /** "Off route" again at most this often while still off it. */
  offRouteRepeatMs: 120_000,
  /** Within this of the route counts as on it again ("Back on route"), and as joining it at the start. */
  onRouteM: 25,
  /** Fixes less accurate than this don't move the directions. */
  maxAccuracyM: 30,
  /** Progress is searched this far back and ahead of the last spot (out-and-backs pass a street twice). */
  searchBackM: 30,
  searchAheadM: 300,
  /** Among spots this much farther away, the earlier one along the route wins. */
  matchSlackM: 10,
  /** Arrived within this of the end (and at least half the route along). */
  arriveM: 25,
  /** A route ending this close to its start is a loop ("Loop closing in 80 metres"). Same as capture's closing. */
  loopCloseM: 20,
  /** A silence this long (a pause) restarts the off-route timer. */
  gapResetMs: 30_000,
  /** Turns: the heading this far before a corner against this far after it. */
  turnWindowM: 15,
  /** Corners closer than this are one turn, at its sharpest. */
  turnClusterM: 25,
  /** No turns this close to the route's start or end. */
  turnEdgeSkipM: 15,
  minTurnDeg: 35,
  slightBelowDeg: 60,
  sharpFromDeg: 135,
  uTurnFromDeg: 165,
} as const;

/** Auto-built loops (step 22). Each build costs one Directions request per candidate (+1 when it needs resizing). */
export const autoLoopConfig = {
  /** Loops tried per build: each is routed and projected, so keep it small (~0.75 s of server time each). */
  candidatesPerBuild: 3,
  /** Paths run longer than the straight waypoint square; the first guess divides by this. */
  detourFactor: 1.3,
  /** A routed loop further than this share off the target is resized once. */
  resizeOffShare: 0.2,
  /** "Prefer new land" picks among loops within this share of the target (all of them if none are). */
  preferWithinShare: 0.25,
  minTargetM: 1000,
  targetDefaultM: { walk: 3000, run: 5000, hybrid: 4000, cycle: 15000 } satisfies Record<
    ActivityType,
    number
  >,
  targetStepM: { walk: 500, run: 1000, hybrid: 500, cycle: 2500 } satisfies Record<
    ActivityType,
    number
  >,
} as const;
