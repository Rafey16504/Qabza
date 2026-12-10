import type { ActivityType } from '@qabza/shared';

/** Planned-route tuning for the app (the server's limits live in private.route_config and @qabza/shared). */
export const routesConfig = {
  /** A snap request slower than this draws a straight leg instead. */
  snapTimeoutMs: 8000,
  /** The projected capture refreshes once the drawing has been still this long. */
  projectionDebounceMs: 700,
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
