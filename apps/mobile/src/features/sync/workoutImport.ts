import {
  activityNameMaxLength,
  maxUploadPoints,
  trailUploadSchema,
  type ActivityType,
  type TrailUpload,
  type UploadPoint,
} from '@qabza/shared';

import { isPermanentUploadError } from '@/features/activity/uploadPolicy';

import type { RouteFix, SourceId, Workout } from './workoutSource';

// Pure rules for turning a store's workout into an upload (or a reason it can't be one). No I/O here.

/** Why a workout wasn't added; each has a sentence in t.sync.skipReasons and lands in the inbox. */
export type SkipReason =
  'untrusted_app' | 'already_recorded' | 'no_route' | 'route_not_shared' | 'invalid';

export interface TimeRange {
  startMs: number;
  endMs: number;
}

export type WorkoutDecision =
  /** Not a walk, run or ride: not ours to import, and not worth an inbox row. */
  | { kind: 'ignore' }
  | { kind: 'skip'; reason: SkipReason }
  /** The store wants the player's OK before handing over the route. */
  | { kind: 'needsRoute' }
  | { kind: 'upload'; type: ActivityType; points: UploadPoint[] };

// Apple Watch workouts carry a per-device source (com.apple.health.<device UUID>): one app id stands for all of them,
// so the trusted list can name it.
const appleWatchPrefix = 'com.apple.health.';

// The app's own bundle id (app.config.ts BUNDLE_ID): Qabza's recordings saved to Apple Health come back with it.
const qabzaBundleId = 'com.qabza.app';

/** True for a workout Qabza itself saved to the health store: never imported, so nothing loops. */
export function isQabzaWorkout(bundleId: string): boolean {
  return bundleId === qabzaBundleId;
}

/** A HealthKit source's bundle id as the trusted list names it. */
export function healthKitAppId(bundleId: string): string {
  return bundleId.startsWith(appleWatchPrefix) ? 'com.apple.health' : bundleId;
}

export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return a.startMs < b.endMs && a.endMs > b.startMs;
}

/**
 * Route fixes → upload points: inside the workout, in strictly increasing time (duplicates and stragglers dropped),
 * one segment, never mocked (the store has no such flag; the trusted-app list stands in for it). Thinned evenly to
 * the upload limit, keeping the first and last fix.
 */
export function routeToPoints(fixes: RouteFix[], range: TimeRange): UploadPoint[] {
  const ordered = fixes
    .filter(
      (fix) => Number.isFinite(fix.tsMs) && fix.tsMs >= range.startMs && fix.tsMs <= range.endMs,
    )
    .sort((a, b) => a.tsMs - b.tsMs)
    .filter((fix, index, all) => index === 0 || fix.tsMs > (all[index - 1]?.tsMs ?? -Infinity));
  const kept =
    ordered.length <= maxUploadPoints
      ? ordered
      : Array.from(
          { length: maxUploadPoints },
          (_, i) => ordered[Math.round((i * (ordered.length - 1)) / (maxUploadPoints - 1))],
        ).filter((fix) => fix !== undefined);
  return kept.map((fix) => ({
    tsMs: fix.tsMs,
    lat: fix.lat,
    lng: fix.lng,
    accuracyM: fix.accuracyM,
    speedMps: null,
    mocked: false,
    segment: 0,
  }));
}

/** What to do with a workout, cheapest checks first (so the player is never asked for a route we'd refuse). */
export function decideWorkout(
  workout: Workout,
  trustedApps: ReadonlySet<string>,
  localActivities: readonly TimeRange[],
  fixes: RouteFix[] | null = null,
): WorkoutDecision {
  if (workout.type === null) return { kind: 'ignore' };
  if (!trustedApps.has(workout.appId)) return { kind: 'skip', reason: 'untrusted_app' };
  const range = { startMs: workout.startedAtMs, endMs: workout.endedAtMs };
  if (localActivities.some((local) => overlaps(range, local))) {
    return { kind: 'skip', reason: 'already_recorded' };
  }
  const routeFixes = fixes ?? (workout.route.kind === 'fixes' ? workout.route.fixes : null);
  if (routeFixes === null) {
    return workout.route.kind === 'needsConsent'
      ? { kind: 'needsRoute' }
      : { kind: 'skip', reason: 'no_route' };
  }
  const points = routeToPoints(routeFixes, range);
  if (points.length < 2) return { kind: 'skip', reason: 'no_route' };
  return { kind: 'upload', type: workout.type, points };
}

/** The watch app's title when it fits, else the fallback ("Morning run"). */
export function importName(title: string | null, fallback: string): string {
  const trimmed = title?.trim() ?? '';
  return trimmed.length > 0 && trimmed.length <= activityNameMaxLength ? trimmed : fallback;
}

/** The upload for a workout, or null when it breaks the shared rules (the server would refuse it too). */
export function importUpload(
  workout: Workout,
  decision: Extract<WorkoutDecision, { kind: 'upload' }>,
  clientId: string,
  source: SourceId,
  name: string,
): TrailUpload | null {
  const parsed = trailUploadSchema.safeParse({
    clientId,
    type: decision.type,
    startedAtMs: workout.startedAtMs,
    endedAtMs: workout.endedAtMs,
    points: decision.points,
    name,
    source: { kind: source, app: workout.appId },
  });
  return parsed.success ? parsed.data : null;
}

/** An upload error → why the workout can't be added, or null when it's worth trying again next sync. */
export function skipReasonForError(error: unknown): SkipReason | null {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23P01') {
    return 'already_recorded';
  }
  return isPermanentUploadError(error) ? 'invalid' : null;
}
