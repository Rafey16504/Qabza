import {
  maxUploadSteps,
  trailUploadSchema,
  type TrailUpload,
  type UploadPoint,
} from '@qabza/shared';

import { applyMotionHints } from './motionHints';
import { recorderConfig } from './recorderConfig';
import { countsSteps } from './stepHints';
import type { StoredPoint } from './types';
import type { QueuedUpload } from './uploadStore';

export type UploadPayload =
  | { kind: 'ready'; upload: TrailUpload }
  /** No segment has two fixes: nothing could ever be claimed, so the activity is dropped locally. */
  | { kind: 'empty' }
  /** Fails the shared schema (e.g. longer than the point cap): the server would refuse it too. */
  | { kind: 'invalid' };

/**
 * Builds the upload for a finished activity. A fix older than the start by more than staleFixToleranceMs is a cached
 * location the GPS replayed at start, not part of the walk, so it's dropped. The span then covers every kept fix
 * (GPS time and the phone clock can differ by a few seconds). Motion spans split off sustained vehicle stretches and
 * become per-segment hints; the step total, name and note go along when set.
 */
export function buildTrailUpload(
  activity: QueuedUpload,
  points: readonly StoredPoint[],
): UploadPayload {
  const earliestMs = activity.startedAtMs - recorderConfig.staleFixToleranceMs;
  const kept: UploadPoint[] = points
    .filter((p) => p.tsMs >= earliestMs)
    .map(({ tsMs, lat, lng, accuracyM, speedMps, mocked, segment }) => ({
      tsMs,
      lat,
      lng,
      accuracyM,
      speedMps,
      mocked,
      segment,
    }));
  const perSegment = new Map<number, number>();
  for (const p of kept) perSegment.set(p.segment, (perSegment.get(p.segment) ?? 0) + 1);
  if (![...perSegment.values()].some((count) => count >= 2)) return { kind: 'empty' };

  const first = kept[0];
  const last = kept[kept.length - 1];
  const hinted = applyMotionHints(kept, activity.motion);
  const note = activity.note?.trim() ?? '';
  const parsed = trailUploadSchema.safeParse({
    clientId: activity.id,
    type: activity.type,
    startedAtMs: Math.min(activity.startedAtMs, first?.tsMs ?? activity.startedAtMs),
    endedAtMs: Math.max(activity.endedAtMs, last?.tsMs ?? activity.endedAtMs),
    points: hinted.points,
    ...(hinted.motion.length > 0 && { motion: hinted.motion }),
    ...(hasSteps(activity) && { steps: activity.steps }),
    ...(activity.name !== null && { name: activity.name }),
    ...(note !== '' && { note }),
  });
  return parsed.success ? { kind: 'ready', upload: parsed.data } : { kind: 'invalid' };
}

/** A step total the server takes (a bad one is left out: a hint is never worth failing the upload over). */
function hasSteps(activity: QueuedUpload): activity is QueuedUpload & { steps: number } {
  return (
    activity.steps !== null &&
    activity.steps > 0 &&
    activity.steps <= maxUploadSteps &&
    Number.isInteger(activity.steps) &&
    countsSteps(activity.type)
  );
}
