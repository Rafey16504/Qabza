import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { createClaimEstimator, type ClosedLoop } from './claimEstimate';
import type { StatPoint } from './stats';

// Step 42: loops in the live estimate, against the fixtures/gpx routes. The expected numbers are what the server's
// private.capture_area + area_cells give for the same lines (local stack, step 42): the phone's raster mirror must
// stay within a few percent of them.

const metresPerDegLat = 111_195;

function gpx(name: string): StatPoint[] {
  const text = readFileSync(
    new URL(`../../../../../fixtures/gpx/${name}`, import.meta.url),
    'utf8',
  );
  const matches = [...text.matchAll(/lat="([\d.]+)" lon="([\d.]+)"><time>([^<]+)</g)];
  return matches.map(([, lat, lng, time]) => ({
    segment: 0,
    tsMs: Date.parse(time ?? ''),
    lat: Number(lat),
    lng: Number(lng),
    accuracyM: 5,
  }));
}

const loop = gpx('closed-loop.gpx');
const eight = gpx('figure-eight.gpx');
const line = gpx('straight-line.gpx');

/** Three laps of the loop, each fix drifted by up to ~6 m (as in loop_capture.test.sql). */
const laps: StatPoint[] = [0, 1, 2].flatMap((k) =>
  loop.map((p, i) => {
    const j = k * loop.length + i;
    const eastM = 4 * Math.sin(j / 150);
    const northM = 4 * Math.sin(j / 230);
    return {
      ...p,
      tsMs: p.tsMs + k * loop.length * 1000,
      lat: p.lat + northM / metresPerDegLat,
      lng: p.lng + eastM / (metresPerDegLat * Math.cos((p.lat * Math.PI) / 180)),
    };
  }),
);

/** From fix `at` on, each fix sits where the walk was `skip` fixes later: the GPS jumps ahead along the route and the
 * trail goes on from there (as gps_jumps.test.sql's skipped steps). */
function jumpAhead(points: readonly StatPoint[], at: number, skip: number): StatPoint[] {
  return points.flatMap((p, i) => {
    if (i < at) return [p];
    const ahead = points[i + skip];
    return ahead ? [{ ...ahead, tsMs: p.tsMs }] : [];
  });
}

function run(points: readonly StatPoint[], batch = points.length) {
  const estimate = createClaimEstimator('run');
  const loops: ClosedLoop[] = [];
  for (let i = 0; i < points.length; i += batch)
    loops.push(...estimate.add(points.slice(i, i + batch)));
  return { estimate, loops };
}

const near = (value: number, expected: number, tolerance = 0.06) =>
  Math.abs(value - expected) / expected <= tolerance;

describe('loops in the claim estimate', () => {
  it('a closed loop counts its enclosed area, announced once', () => {
    const { estimate, loops } = run(loop, 1);
    expect(near(estimate.areaM2(), 282_900)).toBe(true);
    expect(loops).toHaveLength(1);
    expect(near(loops[0]?.areaM2 ?? 0, 282_500)).toBe(true);
  });

  it('a figure-eight closes two loops', () => {
    const { estimate, loops } = run(eight, 1);
    expect(near(estimate.areaM2(), 62_400, 0.08)).toBe(true);
    expect(loops).toHaveLength(2);
  });

  it('drifting laps count the loop once and announce it once', () => {
    const { estimate, loops } = run(laps, 1);
    expect(near(estimate.areaM2(), 276_500)).toBe(true);
    expect(loops).toHaveLength(1);
  });

  it('no loop: a straight line keeps its corridor and closes nothing', () => {
    const { estimate, loops } = run(line, 1);
    expect(near(estimate.areaM2(), 10_700, 0.1)).toBe(true);
    expect(loops).toHaveLength(0);
  });

  it('the same answer whether fed fix by fix or all at once', () => {
    expect(run(loop).estimate.areaM2()).toBe(run(loop, 1).estimate.areaM2());
    expect(run(loop).loops).toHaveLength(1);
  });

  it('a tail keeps its corridor up to the loop; trail on the loop adds no strip', () => {
    const start = loop[0];
    if (start === undefined) throw new Error('fixture');
    const metresPerDegLng = metresPerDegLat * Math.cos((start.lat * Math.PI) / 180);
    // 150 m from the west at running pace, then the loop.
    const tail = Array.from({ length: 50 }, (_, i) => ({
      ...start,
      tsMs: start.tsMs - (50 - i) * 1000,
      lng: start.lng - (150 - i * 3) / metresPerDegLng,
    }));
    const withTail = run([...tail, ...loop], 1).estimate.areaM2();
    const alone = run(loop, 1).estimate.areaM2();
    // The server adds 1,600 m² (≈ 150 m × 11 m).
    expect(withTail - alone).toBeGreaterThan(1_100);
    expect(withTail - alone).toBeLessThan(2_400);
  });

  it('a pause resumed close by still closes the loop', () => {
    const paused = loop.map((p, i) => (i < 300 ? p : { ...p, segment: 1, tsMs: p.tsMs + 120_000 }));
    expect(run(paused, 1).loops).toHaveLength(1);
  });

  it('one GPS jump (a too-fast fix) does not lose the loop; two in a row do (as gps_jumps.test.sql)', () => {
    // The loop's fixes are ~3 m apart. Fix 300 lands 5 fixes ahead (15 m in 1 s, over the on-foot 12.5 m/s) and the run
    // goes on from there: 18 m in 2 s from fix 299 is plausible, so only fix 300 is dropped, as private.clean_trail does.
    const oneJump = jumpAhead(loop, 300, 5);
    expect(run(oneJump, 1).loops).toHaveLength(1);
    expect(run(oneJump).loops).toHaveLength(1);
    expect(near(run(oneJump).estimate.areaM2(), run(loop).estimate.areaM2(), 0.02)).toBe(true);
    // Fix 301 jumps 8 fixes more: neither fast fix is a plausible step from the fix before the other.
    expect(run(jumpAhead(oneJump, 301, 8), 1).loops).toHaveLength(0);
  });

  it('leaves the player’s privacy zones out', () => {
    const lats = loop.map((p) => p.lat);
    const lngs = loop.map((p) => p.lng);
    const center = {
      latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
      longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    };
    const estimate = createClaimEstimator('run');
    estimate.setZones([{ center, radiusM: 100 }]);
    const loops = estimate.add(loop);
    const cut = run(loop).estimate.areaM2() - estimate.areaM2();
    expect(near(cut, Math.PI * 100 ** 2, 0.1)).toBe(true);
    expect(near(loops[0]?.areaM2 ?? 0, 282_500 - Math.PI * 100 ** 2)).toBe(true);
  });
});
