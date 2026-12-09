import { describe, expect, it } from 'vitest';

import { createClaimEstimator } from './claimEstimate';
import type { StatPoint } from './stats';

const t0 = 1_764_500_000_000;
const metresPerDegLat = 111_195;

/** A fix every second heading north from Lahore at 1.5 m/s. */
const walk = (n: number, segment = 0, from = 0, accuracyM: number | null = 5): StatPoint[] =>
  Array.from({ length: n }, (_, i) => ({
    segment,
    tsMs: t0 + (from + i) * 1000,
    lat: 31.5 + ((from + i) * 1.5) / metresPerDegLat,
    lng: 74.3,
    accuracyM,
  }));

/** The same fixes `s` seconds later. */
const shift = (s: number) => (point: StatPoint) => ({ ...point, tsMs: point.tsMs + s * 1000 });

describe('createClaimEstimator', () => {
  it('covers about a 20 m wide corridor along a straight walk', () => {
    const estimate = createClaimEstimator('walk');
    estimate.add(walk(668)); // ~1 km
    // 1 km × 20 m = 20,000 m², give or take the grid and the round ends.
    expect(estimate.areaM2()).toBeGreaterThan(18_000);
    expect(estimate.areaM2()).toBeLessThan(22_500);
  });

  it('gives the same answer fed all at once or a few fixes at a time', () => {
    const all = createClaimEstimator('run');
    all.add(walk(200));
    const chunked = createClaimEstimator('run');
    const trail = walk(200);
    for (let i = 0; i < trail.length; i += 7) chunked.add(trail.slice(i, i + 7));
    expect(chunked.areaM2()).toBe(all.areaM2());
  });

  it('never bridges a pause or an impossible jump, and skips inaccurate fixes', () => {
    const paused = createClaimEstimator('walk');
    paused.add([...walk(2, 0, 0), ...walk(2, 1, 600)]);
    const straight = createClaimEstimator('walk');
    straight.add(walk(602));
    expect(paused.areaM2()).toBeLessThan(straight.areaM2() / 10);

    const rough = createClaimEstimator('walk');
    rough.add(walk(100, 0, 0, 50));
    rough.add(walk(100, 0, 100, null));
    expect(rough.areaM2()).toBe(0);
  });

  it('bridges a pause or a gap resumed close by, not one resumed far away (step 40)', () => {
    // 100 fixes, then 5 minutes later the walk goes on 15 m further north.
    const resumeNear = (segment: number) => [
      ...walk(100, 0, 0),
      ...walk(100, segment, 110).map(shift(300)),
    ];
    const straight = createClaimEstimator('walk');
    straight.add(walk(210));
    for (const segment of [0, 1]) {
      const near = createClaimEstimator('walk');
      near.add(resumeNear(segment));
      expect(near.areaM2()).toBe(straight.areaM2());
    }
    // A gap in one segment resumed 150 m away: no line across it.
    const far = createClaimEstimator('walk');
    far.add([...walk(100, 0, 0), ...walk(100, 0, 200).map(shift(300))]);
    const twoWalks = createClaimEstimator('walk');
    twoWalks.add(walk(100, 0, 0));
    twoWalks.add(walk(100, 1, 200));
    expect(far.areaM2()).toBe(twoWalks.areaM2());
  });

  it('counts standing still as one small patch', () => {
    const still = createClaimEstimator('walk');
    const here = walk(1)[0];
    if (here === undefined) throw new Error('fixture');
    still.add(Array.from({ length: 60 }, (_, i) => ({ ...here, tsMs: here.tsMs + i * 1000 })));
    expect(still.areaM2()).toBeGreaterThan(0);
    expect(still.areaM2()).toBeLessThanOrEqual(600);
  });
});
