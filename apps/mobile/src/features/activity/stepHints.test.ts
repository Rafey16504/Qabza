import { describe, expect, it } from 'vitest';

import type { MotionSpan } from './motionHints';
import type { StatPoint } from './stats';
import { cadenceSpans, runningStretches, stepBuckets, stepTotal, countsSteps } from './stepHints';

const metresPerDegLat = 111_195;

/** A straight northward track: one fix a second at speedMps, in one segment unless told otherwise. */
function track(
  fromMs: number,
  seconds: number,
  speedMps: number,
  segment = 0,
  startLat = 31.5,
): StatPoint[] {
  return Array.from({ length: seconds + 1 }, (_, i) => ({
    segment,
    tsMs: fromMs + i * 1000,
    lat: startLat + (i * speedMps) / metresPerDegLat,
    lng: 74.3,
    accuracyM: 5,
  }));
}

/** Where a track ends, so the next one carries on without a jump. */
const endLat = (points: StatPoint[]) => points.at(-1)?.lat ?? 0;

describe('runningStretches', () => {
  it('gives each segment its first to last fix and skips single fixes', () => {
    const points = [
      { segment: 0, tsMs: 0 },
      { segment: 0, tsMs: 10_000 },
      { segment: 1, tsMs: 50_000 },
      { segment: 2, tsMs: 70_000 },
      { segment: 2, tsMs: 90_000 },
    ];
    expect(runningStretches(points)).toEqual([
      [0, 10_000],
      [70_000, 90_000],
    ]);
  });
});

describe('stepBuckets', () => {
  it('cuts each stretch into 30 s pieces, the last one shorter', () => {
    expect(
      stepBuckets([
        [0, 70_000],
        [100_000, 110_000],
      ]),
    ).toEqual([
      [0, 30_000],
      [30_000, 60_000],
      [60_000, 70_000],
      [100_000, 110_000],
    ]);
  });
});

describe('stepTotal', () => {
  it('is null when the phone has no count or counted nothing', () => {
    expect(stepTotal(null)).toBeNull();
    expect(stepTotal([0, 0.3])).toBeNull();
    expect(stepTotal([10.4, 20.4])).toBe(31);
  });
});

describe('countsSteps', () => {
  it('shows no steps for cycling', () => {
    expect(countsSteps('cycle')).toBe(false);
    expect(countsSteps('hybrid')).toBe(true);
  });
});

describe('cadenceSpans', () => {
  const hints = (
    points: StatPoint[],
    counts: (index: number) => number,
    motion: MotionSpan[] = [],
  ) => {
    const buckets = stepBuckets(runningStretches(points));
    return cadenceSpans(
      points,
      buckets,
      buckets.map((_, i) => counts(i)),
      motion,
    );
  };

  it('marks stepping buckets on foot, merged', () => {
    expect(hints(track(0, 90, 3), () => 80)).toEqual([{ fromMs: 0, toMs: 90_000, kind: 'foot' }]);
  });

  it('leaves a run alone: steps throughout, even at sprint speed', () => {
    expect(hints(track(0, 300, 8), () => 90).every((s) => s.kind === 'foot')).toBe(true);
  });

  // Walk 2 min, ride 3 min at 5 m/s with no steps, walk 1 min: buckets 0–3 and 10+ have steps.
  const walkRideWalk = () => {
    const walk = track(0, 120, 1.5);
    const ride = track(121_000, 180, 5, 0, endLat(walk));
    return [...walk, ...ride, ...track(302_000, 60, 1.5, 0, endLat(ride))];
  };
  const steppingAround = (i: number) => (i < 4 || i > 9 ? 50 : 0);

  it('drops a slow rickshaw: 3 min at 5 m/s with no steps between two walks', () => {
    expect(hints(walkRideWalk(), steppingAround)).toContainEqual({
      fromMs: 120_000,
      toMs: 300_000,
      kind: 'vehicle',
    });
  });

  it('never drops a tail with no steps after it (the sensor may have stopped reporting)', () => {
    const walk = track(0, 120, 1.5);
    const points = [...walk, ...track(121_000, 180, 5, 0, endLat(walk))];
    expect(hints(points, (i) => (i < 4 ? 50 : 0)).some((s) => s.kind === 'vehicle')).toBe(false);
  });

  it('never decides on cadence alone: the motion sensor said on foot', () => {
    const motion: MotionSpan[] = [{ fromMs: 200_000, toMs: 260_000, kind: 'foot' }];
    const spans = hints(walkRideWalk(), steppingAround, motion);
    expect(spans.some((s) => s.kind === 'vehicle')).toBe(false);
  });

  it('keeps short step-free stretches, standing still and fast ones', () => {
    // 90 s at 5 m/s with no steps (too short), then standing 3 min with no steps (too slow).
    const walk = track(0, 60, 1.5);
    const shortRide = [...walk, ...track(61_000, 90, 5, 0, endLat(walk))];
    expect(hints(shortRide, (i) => (i < 2 ? 40 : 0)).some((s) => s.kind === 'vehicle')).toBe(false);
    const standing = [...walk, ...track(61_000, 180, 0, 0, endLat(walk))];
    expect(hints(standing, (i) => (i < 2 ? 40 : 0)).some((s) => s.kind === 'vehicle')).toBe(false);
    const fast = [...walk, ...track(61_000, 180, 12, 0, endLat(walk))];
    expect(hints(fast, (i) => (i < 2 ? 40 : 0)).some((s) => s.kind === 'vehicle')).toBe(false);
  });

  it('gives no hints when the phone counted no steps at all (broken or missing sensor)', () => {
    expect(hints(track(0, 300, 5), () => 0)).toEqual([]);
  });

  it('never joins step-free buckets across a pause', () => {
    const points = [
      ...track(0, 60, 1.5),
      ...track(61_000, 70, 5),
      ...track(500_000, 70, 5, 1, 31.7),
    ];
    expect(hints(points, (i) => (i < 2 ? 40 : 0)).some((s) => s.kind === 'vehicle')).toBe(false);
  });
});
