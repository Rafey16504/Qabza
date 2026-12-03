import type { ActivityType } from '@qabza/shared';

import { recorderConfig } from '@/features/activity/recorderConfig';
import { trailDistanceM } from '@/features/activity/stats';
import type { LocalActivity, StoredPoint } from '@/features/activity/types';

// A finished Qabza recording as it goes to the phone's health store (Apple Health only, opt-in). Pure: healthKit.ts
// writes it. Only the recorder makes these, so a workout that came in from Health is never written back.

/** One route fix as the store wants it; null accuracy means the phone didn't say. */
export interface HealthRouteFix {
  tsMs: number;
  lat: number;
  lng: number;
  accuracyM: number | null;
  speedMps: number | null;
}

export interface HealthWorkout {
  /** Where the workout came from: only the phone's own recorder is ever written to a health store. */
  origin: 'recorder';
  /** The local activity id, kept in the workout's metadata. */
  clientId: string;
  type: ActivityType;
  startedAtMs: number;
  endedAtMs: number;
  /** The distance the player saw while recording. */
  distanceM: number;
  route: HealthRouteFix[];
}

/** True only for a workout the phone's recorder made (never one imported from a health store). */
export function canWriteToHealth(workout: { origin: string }): boolean {
  return workout.origin === 'recorder';
}

/**
 * A finished local activity and its fixes → the workout to save. Mocked fixes and the stale cached fix some phones
 * replay at start stay out (as in the upload). Null when the activity isn't finished or has fewer than two fixes.
 */
export function toHealthWorkout(
  activity: LocalActivity,
  points: readonly StoredPoint[],
): HealthWorkout | null {
  if (activity.status !== 'finished' || activity.endedAtMs === null) return null;
  const earliestMs = activity.startedAtMs - recorderConfig.staleFixToleranceMs;
  const kept = points.filter((p) => !p.mocked && p.tsMs >= earliestMs);
  const first = kept[0];
  const last = kept.at(-1);
  if (!first || !last || kept.length < 2) return null;
  return {
    origin: 'recorder',
    clientId: activity.id,
    type: activity.type,
    startedAtMs: Math.min(activity.startedAtMs, first.tsMs),
    endedAtMs: Math.max(activity.endedAtMs, last.tsMs),
    distanceM: trailDistanceM(kept, activity.type),
    route: kept.map(({ tsMs, lat, lng, accuracyM, speedMps }) => ({
      tsMs,
      lat,
      lng,
      accuracyM,
      speedMps,
    })),
  };
}
