import { describe, expect, it } from 'vitest';

import { createClaimEstimator } from './claimEstimate';
import { cellKey, forCellsNearSegment, project, type XY } from './claimGrid';
import { recorderConfig } from './recorderConfig';
import type { StatPoint } from './stats';

// Step 44: the live estimate closes loops against the player's own land, as private.land_enclosure does (the same
// ~199 m square as land_fence.test.sql: land shaped like a U, a walk down the open west side).

const metresPerDegLat = 111_195;
const corner = { lat: 31.6, lng: 74.33 };
const side = 198.8;
const cell = recorderConfig.estimateCellSizeM;
const half = recorderConfig.estimateCorridorHalfWidthM;

/** The point `east` / `north` metres from the square's south-west corner. */
function at(east: number, north: number) {
  return {
    lat: corner.lat + north / metresPerDegLat,
    lng: corner.lng + east / (metresPerDegLat * Math.cos((corner.lat * Math.PI) / 180)),
  };
}

type Side = [[number, number], [number, number]];

/** My cells along the given sides of the square, as capture leaves them (an ~11 m corridor). */
function land(sides: Side[]): Set<string> {
  const cells = new Set<string>();
  for (const [[e0, n0], [e1, n1]] of sides) {
    const a: XY = project(at(e0, n0));
    const b: XY = project(at(e1, n1));
    forCellsNearSegment(a, b, half, cell, (cx, cy) => cells.add(cellKey(cx, cy)));
  }
  return cells;
}

const u = land([
  [
    [0, 0],
    [side, 0],
  ],
  [
    [side, 0],
    [side, side],
  ],
  [
    [side, side],
    [0, side],
  ],
]);
const ring = new Set([
  ...u,
  ...land([
    [
      [0, side],
      [0, 0],
    ],
  ]),
]);

/** A walk south from the north-west corner, one fix a second, 1.4 m apart. */
function southFromNorthWest(metres: number): StatPoint[] {
  return Array.from({ length: Math.floor(metres / 1.4) + 1 }, (_, i) => ({
    segment: 0,
    tsMs: 1_764_500_000_000 + i * 1000,
    ...at(0, side - i * 1.4),
    accuracyM: 5,
  }));
}

function run(points: readonly StatPoint[], cells: ReadonlySet<string>) {
  const estimate = createClaimEstimator('walk');
  estimate.setLand(cells);
  const loops = estimate.add(points);
  return { areaM2: estimate.areaM2(), loops };
}

describe('land fence in the claim estimate', () => {
  it('a walk closing my U encloses its inside, announced once', () => {
    const { areaM2, loops } = run(southFromNorthWest(side), u);
    expect(loops).toHaveLength(1);
    expect(loops[0]?.areaM2).toBeGreaterThan(30_000);
    expect(areaM2).toBeGreaterThan(35_000);
  });

  it('a walk stopping 60 m short encloses nothing', () => {
    const { areaM2, loops } = run(southFromNorthWest(side - 60), u);
    expect(loops).toHaveLength(0);
    expect(areaM2).toBeLessThan(2_500);
  });

  it('a walk ending 25 m from my land is linked to it, announced only once it pauses there', () => {
    const estimate = createClaimEstimator('walk');
    estimate.setLand(u);
    expect(estimate.add(southFromNorthWest(side - 25))).toHaveLength(0);
    expect(estimate.areaM2()).toBeGreaterThan(35_000);
    expect(estimate.flush(false)).toHaveLength(0);
    const loops = estimate.flush(true);
    expect(loops).toHaveLength(1);
    expect(loops[0]?.areaM2).toBeGreaterThan(30_000);
  });

  it('announces my U closed when the walk is within 5 m of my land, not at the 30 m link', () => {
    const estimate = createClaimEstimator('walk');
    estimate.setLand(u);
    const points = southFromNorthWest(side);
    const at = points.flatMap((p, i) => (estimate.add([p]).length > 0 ? [i] : []));
    expect(at).toHaveLength(1);
    // My land reaches up to ~10 m north of the corner (its strip), so within 5 m of it is at most ~15 m from the end.
    expect(side - (at[0] ?? 0) * 1.4).toBeLessThanOrEqual(16);
  });

  it('fed fix by fix (as the phone records), closing my U still encloses it', () => {
    // The fence search used to run once, when the trail first came within reach of the land again (~35 m out, too far
    // for the 30 m link), and never again while the walk went on along the land: the phone never showed the loop.
    const estimate = createClaimEstimator('walk');
    estimate.setLand(u);
    const loops = southFromNorthWest(side).flatMap((p) => estimate.add([p]));
    expect(loops).toHaveLength(1);
    expect(estimate.areaM2()).toBeGreaterThan(35_000);
  });

  it('a fence closed just before the fixes stop counts once flushed (25 m short, then a pause)', () => {
    // Fix by fix, the closing fixes come within estimateLoopCheckEveryS of the last search; the walk then stops.
    const estimate = createClaimEstimator('walk');
    estimate.setLand(u);
    const loops = southFromNorthWest(side - 25).flatMap((p) => estimate.add([p]));
    const flushed = estimate.flush(true);
    expect([...loops, ...flushed]).toHaveLength(1);
    expect(estimate.areaM2()).toBeGreaterThan(35_000);
    expect(estimate.flush(true)).toHaveLength(0);
  });

  it('a hole my land already had is not new', () => {
    const walkOnLand: StatPoint[] = Array.from({ length: 80 }, (_, i) => ({
      segment: 0,
      tsMs: 1_764_500_000_000 + i * 1000,
      ...at(20 + i * 1.4, 0),
      accuracyM: 5,
    }));
    expect(run(walkOnLand, ring).loops).toHaveLength(0);
  });

  it('without land the walk is a plain corridor', () => {
    const { areaM2, loops } = run(southFromNorthWest(side), new Set());
    expect(loops).toHaveLength(0);
    expect(areaM2).toBeLessThan(2_500);
  });

  it('land arriving mid-walk is used from the next fixes', () => {
    const points = southFromNorthWest(side);
    const estimate = createClaimEstimator('walk');
    estimate.add(points.slice(0, 100));
    estimate.setLand(u);
    const loops = estimate.add(points.slice(100));
    expect(loops).toHaveLength(1);
    expect(estimate.position()).not.toBeNull();
  });
});
