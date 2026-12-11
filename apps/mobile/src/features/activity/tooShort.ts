import type { ActivityType } from '@qabza/shared';

import { createClaimEstimator } from './claimEstimate';
import { recorderConfig } from './recorderConfig';
import { trailDistanceM, type StatPoint } from './stats';

/**
 * Finished under the minimum distance: it can't claim anything, so it isn't saved (owner, 2026-12-11). Both the
 * distance the player sees and the trail the claim counts must be under it: a screen that says 52 m is never "under 50".
 */
export function isTooShort(points: readonly StatPoint[], type: ActivityType): boolean {
  if (trailDistanceM(points, type) >= recorderConfig.minClaimDistanceM) return false;
  const estimator = createClaimEstimator(type);
  estimator.add(points);
  return estimator.startsInM() !== null;
}
