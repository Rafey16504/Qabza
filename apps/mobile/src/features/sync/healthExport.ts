import { getActivityDb } from '@/features/activity/activityDb';
import { getPointsAfter } from '@/features/activity/activityStore';
import type { LocalActivity, StoredPoint } from '@/features/activity/types';
import { logCode } from '@/lib/logCode';

import { healthKitWriter } from './healthKit';
import { toHealthWorkout } from './healthWorkout';
import { readSaveToHealth } from './syncSettings';

// Saving a finished recording to Apple Health (opt-in, iOS). The points are read before the activity is saved, while
// nothing can upload (and so delete) them; the workout is written once, at save, never from the upload queue's retries.

/** The activity's fixes, read before saving it: hand them to saveToHealth afterwards. */
export async function pointsForHealth(activity: LocalActivity): Promise<StoredPoint[] | null> {
  if (!healthKitWriter || !(await readSaveToHealth())) return null;
  return getPointsAfter(await getActivityDb(), activity.id, 0);
}

/** Writes the finished activity to Apple Health. Never fails the save: a failure is logged and dropped. */
export async function saveToHealth(
  finished: LocalActivity,
  points: readonly StoredPoint[] | null,
): Promise<void> {
  if (!healthKitWriter || points === null) return;
  const workout = toHealthWorkout(finished, points);
  if (!workout || !healthKitWriter.canWrite()) return;
  try {
    await healthKitWriter.saveWorkout(workout);
  } catch (error) {
    logCode('Apple Health workout save failed', error);
  }
}
