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

/** A fix every second heading north-east from Lahore at 1.5 m/s (across the grid's rows and columns). */
const diagonal = (n: number): StatPoint[] =>
  Array.from({ length: n }, (_, i) => ({
    segment: 0,
    tsMs: t0 + i * 1000,
    lat: 31.5 + (i * 1.5 * Math.SQRT1_2) / metresPerDegLat,
    lng: 74.3 + (i * 1.5 * Math.SQRT1_2) / (metresPerDegLat * Math.cos((31.5 * Math.PI) / 180)),
    accuracyM: 5,
  }));

/** n fixes after `at`, one a second, each up to `rM` from it in a spread of directions (standing jitter). */
const stand = (at: StatPoint, n: number, rM: number, accuracyM: number): StatPoint[] =>
  Array.from({ length: n }, (_, i) => {
    const g = i + 1;
    const d = (rM * (((g * 7) % 10) + 1)) / 10;
    const az = (g * 137.5 * Math.PI) / 180;
    return {
      segment: at.segment,
      tsMs: at.tsMs + g * 1000,
      lat: at.lat + (d * Math.cos(az)) / metresPerDegLat,
      lng: at.lng + (d * Math.sin(az)) / (metresPerDegLat * Math.cos((at.lat * Math.PI) / 180)),
      accuracyM,
    };
  });

/** The same fixes `s` seconds later. */
const shift = (s: number) => (point: StatPoint) => ({ ...point, tsMs: point.tsMs + s * 1000 });

describe('createClaimEstimator', () => {
  it('covers about an 11 m wide corridor along a straight walk off the grid lines', () => {
    const estimate = createClaimEstimator('walk');
    estimate.add(diagonal(668)); // ~1 km
    // 1 km × 11 m = 11,000 m², give or take the grid and the round ends (the server's 5.5 m half-width, step 54).
    expect(estimate.areaM2()).toBeGreaterThan(10_000);
    expect(estimate.areaM2()).toBeLessThan(12_500);
  });

  it('says how far is left until claiming starts, then nothing', () => {
    const estimate = createClaimEstimator('walk');
    expect(estimate.startsInM()).toBe(50);
    estimate.add(walk(21)); // ~30 m, counted in steps past the jitter radius
    expect(estimate.areaM2()).toBe(0);
    expect(estimate.startsInM()).toBeGreaterThanOrEqual(20);
    expect(estimate.startsInM()).toBeLessThanOrEqual(26);
    estimate.add(walk(30, 0, 21));
    expect(estimate.startsInM()).toBeNull();
    expect(estimate.areaM2()).toBeGreaterThan(0);
  });

  it('claims one or two whole columns along a grid line, never a broken line', () => {
    const estimate = createClaimEstimator('walk');
    estimate.add(walk(668));
    expect(estimate.areaM2()).toBeGreaterThanOrEqual(9_500); // ≥ one 10 m cell per 10 m walked
    expect(estimate.areaM2()).toBeLessThan(21_000);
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
    // 100 fixes, then 5 minutes later the walk goes on 19.5 m further north (on a fix the straight walk also counts).
    const resumeNear = (segment: number) => [
      ...walk(100, 0, 0),
      ...walk(100, segment, 112).map(shift(300)),
    ];
    const straight = createClaimEstimator('walk');
    straight.add(walk(212));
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

  it('counts nothing for standing still, jitter included (step 26b-4 item 10)', () => {
    const here = walk(1)[0];
    if (here === undefined) throw new Error('fixture');
    for (const accuracyM of [1, 5, 12]) {
      const still = createClaimEstimator('walk');
      still.add(stand(here, 100, 2.4, accuracyM));
      expect(still.areaM2()).toBe(0);
    }
  });

  it('shows 0 until the player has moved the minimum distance', () => {
    const short = createClaimEstimator('walk');
    short.add(walk(27)); // 39 m
    expect(short.areaM2()).toBe(0);
    short.add(walk(20, 0, 27)); // 69 m
    expect(short.areaM2()).toBeGreaterThan(0);
  });

  it('adds nothing while waiting at a crossing', () => {
    const through = createClaimEstimator('walk');
    through.add(walk(200));
    const waited = createClaimEstimator('walk');
    const first = walk(100);
    const last = first.at(-1);
    if (last === undefined) throw new Error('fixture');
    waited.add([...first, ...stand(last, 120, 2.4, 5), ...walk(100, 0, 100).map(shift(121))]);
    expect(Math.abs(waited.areaM2() - through.areaM2())).toBeLessThanOrEqual(300);
  });
});
