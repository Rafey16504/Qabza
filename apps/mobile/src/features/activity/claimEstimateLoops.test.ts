import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { createClaimEstimator, type ClosedLoop } from './claimEstimate';
import { project } from './claimGrid';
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

// Phase B device check (owner, 2026-12-11): capture closes a loop within 20 m, the phone says so only once the trail is
// really back: within 5 m of its earlier line, across it, or at a pause / finish with the gap still open.
describe('when "Loop closed" is announced', () => {
  const origin = { lat: 31.6, lng: 74.3 };
  const stepM = 1.4;

  /** A walk along straight legs between points in metres east / north of the origin, one fix a second. */
  function path(corners: readonly (readonly [number, number])[], fromS = 0): StatPoint[] {
    const points: StatPoint[] = [];
    const push = (east: number, north: number) =>
      points.push({
        segment: 0,
        tsMs: 1_764_500_000_000 + (fromS + points.length) * 1000,
        lat: origin.lat + north / metresPerDegLat,
        lng: origin.lng + east / (metresPerDegLat * Math.cos((origin.lat * Math.PI) / 180)),
        accuracyM: 5,
      });
    corners.forEach(([e1, n1], i) => {
      const [e0, n0] = corners[i - 1] ?? [e1, n1];
      const n = Math.max(1, Math.round(Math.hypot(e1 - e0, n1 - n0) / stepM));
      for (let k = i === 0 ? n : 1; k <= n; k++)
        push(e0 + ((e1 - e0) * k) / n, n0 + ((n1 - n0) * k) / n);
    });
    return points;
  }

  /** Feeds fix by fix; returns how many fixes had been fed at each announcement. */
  function announcedAt(estimate: ReturnType<typeof createClaimEstimator>, points: StatPoint[]) {
    return points.flatMap((p, i) => estimate.add([p]).map(() => i + 1));
  }

  const square = (gapM: number) =>
    path([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, gapM],
    ]);

  it('waits for the trail to be within 5 m of its start, not the 20 m capture closes at', () => {
    const points = square(0);
    const at = announcedAt(createClaimEstimator('walk'), points);
    expect(at).toHaveLength(1);
    const leftM = (points.length - (at[0] ?? 0)) * stepM;
    expect(leftM).toBeLessThanOrEqual(5);
  });

  it('a 10 m gap is captured but not announced, also when the fixes go quiet', () => {
    const estimate = createClaimEstimator('walk');
    expect(announcedAt(estimate, square(10))).toHaveLength(0);
    expect(estimate.flush(false)).toHaveLength(0);
    expect(estimate.areaM2()).toBeGreaterThan(9_000);
  });

  it('a pause or finish announces the loop left open, once', () => {
    const estimate = createClaimEstimator('walk');
    announcedAt(estimate, square(10));
    expect(estimate.flush(true)).toHaveLength(1);
    expect(estimate.flush(true)).toHaveLength(0);
    // Resumed, the walk closes the gap: already announced.
    expect(announcedAt(estimate, square(0).slice(square(10).length))).toHaveLength(0);
  });

  it('crossing the line away from the start closes it there', () => {
    const points = path([
      [0, 0],
      [100, 0],
      [100, 100],
      [50, 100],
      [50, -60],
    ]);
    const at = announcedAt(createClaimEstimator('walk'), points);
    expect(at).toHaveLength(1);
    const past = (points.length - (at[0] ?? 0)) * stepM;
    // Announced from 5 m before the line to a search later (5 s of fixes), never 20 m before it.
    expect(past).toBeLessThanOrEqual(65);
    expect(past).toBeGreaterThan(48);
  });

  it('touching the trail somewhere else does not announce a loop still open', () => {
    // The first square stays 12 m open; the walk goes on and crosses itself far to the west.
    const points = path([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 12],
      [-12, 12],
      [-200, 12],
      [-200, 100],
      [-100, 100],
      [-100, -20],
    ]);
    const estimate = createClaimEstimator('walk');
    expect(announcedAt(estimate, points)).toHaveLength(1);
    expect(estimate.flush(true)).toHaveLength(1);
  });

  it('walking back along the same line announces nothing', () => {
    const estimate = createClaimEstimator('walk');
    const there = path([
      [0, 0],
      [200, 0],
      [0, 3],
    ]);
    expect(announcedAt(estimate, there)).toHaveLength(0);
    expect(estimate.flush(true)).toHaveLength(0);
  });

  it('a second loop along a side of the first is announced too', () => {
    const points = path([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 0],
      [-100, 0],
      [-100, 100],
      [0, 100],
    ]);
    expect(announcedAt(createClaimEstimator('walk'), points)).toHaveLength(2);
  });

  it('a loop takes the squares at least a quarter inside it (as private.loop_cells)', () => {
    const cell = 10;
    /** The squares of the grid at least 25 % inside the polygon, sampled 10 × 10 each. */
    const quarterInside = (corners: readonly (readonly [number, number])[]) => {
      const ring = corners.map(([east, north]) =>
        project({
          lat: origin.lat + north / metresPerDegLat,
          lng: origin.lng + east / (metresPerDegLat * Math.cos((origin.lat * Math.PI) / 180)),
        }),
      );
      const inside = (x: number, y: number) =>
        ring.filter((a, i) => {
          const b = ring[(i + 1) % ring.length] ?? a;
          return a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
        }).length %
          2 ===
        1;
      const xs = ring.map((p) => Math.floor(p.x / cell));
      const ys = ring.map((p) => Math.floor(p.y / cell));
      let count = 0;
      for (let cx = Math.min(...xs); cx <= Math.max(...xs); cx++) {
        for (let cy = Math.min(...ys); cy <= Math.max(...ys); cy++) {
          let hits = 0;
          for (let i = 0.5; i < 10; i++) {
            for (let j = 0.5; j < 10; j++) if (inside(cx * cell + i, cy * cell + j)) hits++;
          }
          if (hits >= 25) count++;
        }
      }
      return count * cell * cell;
    };
    // 80 m blocks, turned and shifted over the grid: each within 12 % of the exact rule, 4 % on average (the old rule,
    // squares by their centre, was 17 % low here).
    const off = Array.from({ length: 20 }, (_, k) => {
      const turn = k * 0.37;
      const corners = [
        [0, 0],
        [80, 0],
        [80, 80],
        [0, 80],
      ].map(
        ([e = 0, n = 0]) =>
          [
            k * 3.1 + e * Math.cos(turn) - n * Math.sin(turn),
            k * 7.7 + e * Math.sin(turn) + n * Math.cos(turn),
          ] as const,
      );
      const estimate = createClaimEstimator('walk');
      estimate.add(path([...corners, corners[0] ?? [0, 0]]));
      return estimate.areaM2() / quarterInside(corners) - 1;
    });
    expect(Math.max(...off.map(Math.abs))).toBeLessThan(0.12);
    expect(Math.abs(off.reduce((a, b) => a + b, 0) / off.length)).toBeLessThan(0.04);
  });
});
