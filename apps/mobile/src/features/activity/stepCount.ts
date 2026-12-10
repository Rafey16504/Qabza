import type { ActivityType } from '@qabza/shared';

import type { MotionSpan } from './motionHints';
import { stepCounts } from './motionSensor';
import type { StatPoint } from './stats';
import {
  cadenceSpans,
  countsSteps,
  runningStretches,
  stepBuckets,
  stepTotal,
  type TimeRange,
} from './stepHints';

// Reading the phone's step count for an activity (step 48): live for the screen, and once at save for the total and
// the cadence hints. Best effort like the motion sensor: no count means no steps shown, never a failed recording.

export interface StepRead {
  buckets: TimeRange[];
  /** Steps per bucket; null when this phone can't count them (or for cycling). */
  counts: number[] | null;
}

/** Live count over the running stretches so far: null when not counted, 0 before the first step. */
export async function liveSteps(
  type: ActivityType,
  points: readonly StatPoint[],
): Promise<number | null> {
  if (!countsSteps(type)) return null;
  const counts = await stepCounts(runningStretches(points));
  return counts === null ? null : Math.round(counts.reduce((sum, n) => sum + n, 0));
}

/** The save's read, done before the motion samples are cleared (the same native store holds both on Android). */
export async function readSteps(
  type: ActivityType,
  points: readonly StatPoint[],
): Promise<StepRead> {
  if (!countsSteps(type)) return { buckets: [], counts: null };
  const buckets = stepBuckets(runningStretches(points));
  return { buckets, counts: await stepCounts(buckets) };
}

/** The stored total and the extra hints for the upload, given the motion sensor's own spans. */
export function stepOutcome(
  points: readonly StatPoint[],
  read: StepRead,
  motion: readonly MotionSpan[],
): { total: number | null; spans: MotionSpan[] } {
  if (read.counts === null) return { total: null, spans: [] };
  return {
    total: stepTotal(read.counts),
    spans: cadenceSpans(points, read.buckets, read.counts, motion),
  };
}
