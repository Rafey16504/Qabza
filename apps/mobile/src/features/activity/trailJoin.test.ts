import { describe, expect, it } from 'vitest';

import type { StatPoint } from './stats';
import { continuesTrail, steadyFixes, trailLines, trailTip } from './trailJoin';

const t0 = 1_764_500_000_000;
const metresPerDegLat = 111_195;

const fix = (segment: number, s: number, northM: number): StatPoint => ({
  segment,
  tsMs: t0 + s * 1000,
  lat: 31.5 + northM / metresPerDegLat,
  lng: 74.3,
  accuracyM: 5,
});

describe('continuesTrail', () => {
  it('runs on within a segment at a plausible speed', () => {
    expect(continuesTrail(1.5, 1, true, 'walk')).toBe(true);
    expect(continuesTrail(20, 1, true, 'walk')).toBe(false);
    expect(continuesTrail(1, 0, true, 'walk')).toBe(false);
  });

  it('joins a pause or gap only when resumed within 30 m', () => {
    expect(continuesTrail(30, 300, false, 'walk')).toBe(true);
    expect(continuesTrail(31, 300, false, 'walk')).toBe(false);
    expect(continuesTrail(25, 60, true, 'walk')).toBe(true);
    expect(continuesTrail(100, 60, true, 'walk')).toBe(false);
    // A short gap is not a break: any plausible step runs on.
    expect(continuesTrail(14, 10, true, 'walk')).toBe(true);
  });
});

describe('trailLines', () => {
  it('draws one line across a pause resumed close by', () => {
    const lines = trailLines([fix(0, 0, 0), fix(0, 1, 6), fix(1, 300, 10), fix(1, 301, 16)]);
    expect(lines.map((l) => l.length)).toEqual([4]);
  });

  it('splits where a pause or gap resumed far away', () => {
    const lines = trailLines([fix(0, 0, 0), fix(0, 1, 6), fix(1, 300, 200), fix(1, 301, 206)]);
    expect(lines.map((l) => l.length)).toEqual([2, 2]);
    const gap = trailLines([fix(0, 0, 0), fix(0, 1, 6), fix(0, 60, 80), fix(0, 61, 86)]);
    expect(gap.map((l) => l.length)).toEqual([2, 2]);
  });

  it('draws nothing for no fixes', () => {
    expect(trailLines([])).toEqual([]);
  });
});

describe('steadyFixes', () => {
  // A phone lying still: fixes hop 12 m north and back every second for a minute, at a 15 m accuracy.
  const resting = Array.from({ length: 60 }, (_, i) => ({
    ...fix(0, i, i % 2 === 0 ? 0 : 12),
    accuracyM: 15,
  }));

  it('draws standing jitter as one point and keeps the dot there', () => {
    expect(steadyFixes(resting)).toHaveLength(1);
    expect(trailLines(resting).map((l) => l.length)).toEqual([1]);
    expect(trailTip(resting, { status: 'recording', segment: 0 })).toEqual(
      trailLines(resting)[0]?.[0],
    );
  });

  it('draws the walk once the player moves off', () => {
    const walk = Array.from({ length: 10 }, (_, i) => fix(0, 60 + i * 5, 20 + i * 7));
    expect(steadyFixes([...resting, ...walk])).toHaveLength(11);
  });

  it('starts fresh after a pause or a gap', () => {
    const resumed = [fix(0, 0, 0), fix(1, 100, 1), fix(1, 101, 2), fix(1, 200, 3)];
    expect(steadyFixes(resumed).map((p) => p.tsMs)).toEqual([t0, t0 + 100_000, t0 + 200_000]);
  });
});

describe('trailTip', () => {
  const points = [fix(0, 0, 0), fix(0, 1, 2), fix(1, 60, 4)];
  const at = (point: StatPoint | undefined) => ({ latitude: point?.lat, longitude: point?.lng });

  it('is the end of the drawn trail while recording', () => {
    const tip = trailTip(points, { status: 'recording', segment: 1 });
    expect(tip).toEqual(at(points[2]));
    expect(tip).toEqual(trailLines(points).at(-1)?.at(-1));
  });

  it('is nothing while paused, or after a resume until its first fix', () => {
    expect(trailTip(points, { status: 'paused', segment: 1 })).toBeNull();
    expect(trailTip(points, { status: 'recording', segment: 2 })).toBeNull();
    expect(trailTip([], { status: 'recording', segment: 0 })).toBeNull();
    expect(trailTip(points, null)).toBeNull();
  });
});
