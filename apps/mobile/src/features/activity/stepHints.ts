import type { ActivityType } from '@qabza/shared';

import type { MotionSpan } from './motionHints';
import { recorderConfig } from './recorderConfig';
import { haversineM, type StatPoint } from './stats';

// Steps (step 48) as numbers and as upload hints. The phone's step source (modules/qabza-motion) answers "how many
// steps between these two times"; this file decides which times to ask about and what the answers mean. Only the
// total and per-segment foot / vehicle hints leave the phone, never the counts over time.

/** A time range [fromMs, toMs]. */
export type TimeRange = readonly [number, number];

/** Cycling shows no steps (a pedal stroke isn't a step, and a phone on the bike counts none). */
export function countsSteps(type: ActivityType): boolean {
  return type !== 'cycle';
}

/** Running stretches: each segment's first to last fix (a segment starts at every resume, so pauses are left out). */
export function runningStretches(
  points: readonly Pick<StatPoint, 'segment' | 'tsMs'>[],
): TimeRange[] {
  const stretches: [number, number][] = [];
  let segment: number | null = null;
  for (const point of points) {
    const last = stretches.at(-1);
    if (last !== undefined && segment === point.segment) last[1] = point.tsMs;
    else stretches.push([point.tsMs, point.tsMs]);
    segment = point.segment;
  }
  return stretches.filter(([from, to]) => to > from);
}

/** Each stretch cut into stepBucketMs pieces (the last one shorter), in order. */
export function stepBuckets(stretches: readonly TimeRange[]): TimeRange[] {
  const buckets: TimeRange[] = [];
  for (const [from, to] of stretches) {
    for (let start = from; start < to; start += recorderConfig.stepBucketMs) {
      buckets.push([start, Math.min(start + recorderConfig.stepBucketMs, to)]);
    }
  }
  return buckets;
}

/** The activity's step total, or null when the phone counted none (no sensor, no permission, or nothing to show). */
export function stepTotal(counts: readonly number[] | null): number | null {
  if (counts === null) return null;
  const total = Math.round(counts.reduce((sum, n) => sum + n, 0));
  return total > 0 ? total : null;
}

/**
 * Hints from the bucket counts, for an on-foot activity whose phone counted steps at all:
 * - a bucket with a step is on foot (the same evidence as the motion sensor's "on foot", step 47);
 * - a run of step-free buckets in one stretch, at least stepFreeVehicleMinMs long, averaging a runner's speed
 *   (stepFreeVehicleMin–MaxSpeedMps) where the motion sensor didn't say on foot, and with steps again after it, is a
 *   vehicle. Cadence alone never decides it: the motion sensor's silence (or vehicle) must agree.
 */
export function cadenceSpans(
  points: readonly StatPoint[],
  buckets: readonly TimeRange[],
  counts: readonly number[],
  motion: readonly MotionSpan[],
): MotionSpan[] {
  if (stepTotal(counts) === null) return [];
  const spans: MotionSpan[] = [];
  const stepFree: [number, number][] = [];
  let previous: { toMs: number; hasSteps: boolean } | null = null;
  for (const [index, [from, to]] of buckets.entries()) {
    const hasSteps = (counts[index] ?? 0) >= 1;
    const continues = previous?.toMs === from && previous.hasSteps === hasSteps;
    const lastFoot = spans.at(-1);
    const lastFree = stepFree.at(-1);
    if (hasSteps && continues && lastFoot) lastFoot.toMs = to;
    else if (hasSteps) spans.push({ fromMs: from, toMs: to, kind: 'foot' });
    else if (continues && lastFree) lastFree[1] = to;
    else stepFree.push([from, to]);
    previous = { toMs: to, hasSteps };
  }
  // Steps after the stretch prove the sensor was still counting: a sensor that stopped reporting looks step-free.
  const lastStepMs = Math.max(0, ...spans.map((s) => s.fromMs));
  for (const [from, to] of stepFree) {
    if (to - from < recorderConfig.stepFreeVehicleMinMs || to > lastStepMs) continue;
    if (motion.some((s) => s.kind === 'foot' && s.fromMs < to && s.toMs > from)) continue;
    const speedMps = pathM(points, from, to) / ((to - from) / 1000);
    if (
      speedMps >= recorderConfig.stepFreeVehicleMinSpeedMps &&
      speedMps <= recorderConfig.stepFreeVehicleMaxSpeedMps
    ) {
      spans.push({ fromMs: from, toMs: to, kind: 'vehicle' });
    }
  }
  return spans.sort((a, b) => a.fromMs - b.fromMs);
}

/** Distance along the fixes inside [from, to], never across a segment change. */
function pathM(points: readonly StatPoint[], from: number, to: number): number {
  let total = 0;
  let previous: StatPoint | null = null;
  for (const point of points) {
    if (point.tsMs < from || point.tsMs > to) continue;
    if (previous?.segment === point.segment) total += haversineM(previous, point);
    previous = point;
  }
  return total;
}
