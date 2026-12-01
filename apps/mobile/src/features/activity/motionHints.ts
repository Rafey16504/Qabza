import { motionKindSchema, type SegmentMotion, type UploadPoint } from '@qabza/shared';
import { z } from 'zod';

import { recorderConfig } from './recorderConfig';

// The phone's motion sensor (modules/qabza-motion) turned into per-segment hints for the upload. Samples stay on the
// phone; only "this segment was on foot / cycling / in a vehicle" is sent, and the server drops vehicle segments
// (flag phone_vehicle). Noisy readings must never cost an honest player: only a confident, sustained vehicle stretch
// gets its own segment, and foot / cycling are hints only.

export const motionSampleSchema = z.object({
  tMs: z.number(),
  kind: z.enum(['foot', 'cycling', 'vehicle', 'still', 'unknown']),
  confidence: z.number(),
});
export type MotionSample = z.infer<typeof motionSampleSchema>;

/** A stretch of time the phone confidently classified, kept on the activity row until upload. */
export const motionSpanSchema = z.object({
  fromMs: z.number(),
  toMs: z.number(),
  kind: motionKindSchema,
});
export type MotionSpan = z.infer<typeof motionSpanSchema>;
export const motionSpansSchema = z.array(motionSpanSchema);

/**
 * Spans from raw samples: a confident foot / cycling / vehicle sample lasts until the next sample (at most
 * motionSampleTtlMs, never past endMs); still, unknown or unsure samples end it. Touching spans of a kind merge.
 */
export function motionSpans(
  samples: readonly MotionSample[],
  startMs: number,
  endMs: number,
): MotionSpan[] {
  const sorted = samples
    .filter((s) => s.tMs >= startMs && s.tMs <= endMs)
    .sort((a, b) => a.tMs - b.tMs);
  const spans: MotionSpan[] = [];
  for (const [index, sample] of sorted.entries()) {
    const kind = motionKindSchema.safeParse(sample.kind);
    if (!kind.success || sample.confidence < recorderConfig.motionMinConfidence) continue;
    const nextMs = sorted[index + 1]?.tMs ?? endMs;
    const toMs = Math.min(nextMs, sample.tMs + recorderConfig.motionSampleTtlMs, endMs);
    const last = spans.at(-1);
    if (last?.kind === kind.data && last.toMs >= sample.tMs) last.toMs = Math.max(last.toMs, toMs);
    else spans.push({ fromMs: sample.tMs, toMs, kind: kind.data });
  }
  return spans;
}

/**
 * Splits the upload's segments where a sustained vehicle span starts and ends (so the server can drop just that
 * part), renumbers segments from 0 and gives each one a hint: vehicle, or the most common of foot / cycling inside it.
 * Segments the phone said nothing about get no hint.
 */
export function applyMotionHints(
  points: readonly UploadPoint[],
  spans: readonly MotionSpan[],
): { points: UploadPoint[]; motion: SegmentMotion[] } {
  const vehicle = spans.filter(
    (s) => s.kind === 'vehicle' && s.toMs - s.fromMs >= recorderConfig.motionMinVehicleSpanMs,
  );
  const kindAt = (tsMs: number) => spans.find((s) => tsMs >= s.fromMs && tsMs <= s.toMs)?.kind;
  const inVehicle = (tsMs: number) => vehicle.some((s) => tsMs >= s.fromMs && tsMs <= s.toMs);

  const out: UploadPoint[] = [];
  const counts: { vehicle: boolean; foot: number; cycling: number }[] = [];
  let prevSegment: number | null = null;
  let prevVehicle = false;
  for (const point of points) {
    const isVehicle = inVehicle(point.tsMs);
    if (prevSegment !== point.segment || prevVehicle !== isVehicle) {
      counts.push({ vehicle: isVehicle, foot: 0, cycling: 0 });
    }
    const current = counts[counts.length - 1];
    if (current === undefined) continue;
    const kind = kindAt(point.tsMs);
    if (kind === 'foot') current.foot++;
    if (kind === 'cycling') current.cycling++;
    out.push({ ...point, segment: counts.length - 1 });
    prevSegment = point.segment;
    prevVehicle = isVehicle;
  }

  const motion: SegmentMotion[] = [];
  for (const [segment, c] of counts.entries()) {
    if (c.vehicle) motion.push({ segment, kind: 'vehicle' });
    else if (c.foot + c.cycling > 0) {
      motion.push({ segment, kind: c.cycling > c.foot ? 'cycling' : 'foot' });
    }
  }
  return { points: out, motion };
}
