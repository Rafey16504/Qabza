import { describe, expect, it } from 'vitest';

import { glidePoint, nextGlide, pointAlong, trailUpTo } from './trailGlide';
import type { LatLng } from './types';

// A line heading north, one step = 0.0001° of latitude (about 11 m).
const at = (step: number): LatLng => ({ latitude: 31.5 + step * 0.0001, longitude: 74.3 });
const line = (steps: number): LatLng[] => Array.from({ length: steps }, (_, i) => at(i));

describe('pointAlong', () => {
  it('shares the way out by length, across vertices', () => {
    const path = [at(0), at(1), at(3)];
    expect(pointAlong(path, 0).at.latitude).toBeCloseTo(at(0).latitude, 9);
    expect(pointAlong(path, 0.5)).toMatchObject({ passed: 1 });
    expect(pointAlong(path, 0.5).at.latitude).toBeCloseTo(at(1.5).latitude, 9);
    expect(pointAlong(path, 0.25).passed).toBe(0);
    expect(pointAlong(path, 1)).toEqual({ at: at(3), passed: 2 });
  });

  it('stays put on a path that does not move', () => {
    expect(pointAlong([at(2), at(2)], 0.5)).toEqual({ at: at(2), passed: 1 });
  });
});

describe('nextGlide', () => {
  const settledOn = (steps: number) => nextGlide(null, 0, [line(steps)], 1000);

  it('starts settled on the first fix, with nothing to glide', () => {
    const glide = settledOn(1);
    expect(glide && glidePoint(glide, 0)).toEqual({ at: at(0), reached: 0, done: true });
  });

  it('glides from the old end to a new fix over the duration', () => {
    const glide = nextGlide(settledOn(1), 0, [line(2)], 1000);
    if (!glide) throw new Error('no glide');
    const half = glidePoint(glide, 500);
    expect(half.reached).toBe(0);
    expect(half.done).toBe(false);
    expect(half.at.latitude).toBeCloseTo(at(0.5).latitude, 9);
    expect(glidePoint(glide, 1000)).toEqual({ at: at(1), reached: 1, done: true });
  });

  it('goes through every fix of a batch, not straight to the last', () => {
    const glide = nextGlide(settledOn(1), 0, [line(4)], 1000);
    if (!glide) throw new Error('no glide');
    expect(glide.path).toEqual([at(0), at(1), at(2), at(3)]);
    expect(glidePoint(glide, 500).reached).toBe(1);
  });

  it('carries on from mid-glide when a fix arrives early', () => {
    const first = nextGlide(settledOn(1), 0, [line(2)], 1000);
    const glide = nextGlide(first, 500, [line(3)], 1000);
    if (!glide) throw new Error('no glide');
    expect(glide.base).toBe(0);
    expect(glide.path[0]?.latitude).toBeCloseTo(at(0.5).latitude, 9);
    expect(glide.path.slice(1)).toEqual([at(1), at(2)]);
    expect(glidePoint(glide, 1000)).toEqual({ at: at(2), reached: 2, done: true });
  });

  it('keeps the running glide when nothing new arrived', () => {
    const first = nextGlide(settledOn(1), 0, [line(2)], 1000);
    expect(nextGlide(first, 300, [line(2)], 1000)).toBe(first);
  });

  it('jumps on a new line (a pause resumed far away) and with reduced motion', () => {
    const newLine = nextGlide(settledOn(3), 0, [line(3), [at(10)]], 1000);
    expect(newLine && glidePoint(newLine, 0)).toEqual({ at: at(10), reached: 0, done: true });
    const still = nextGlide(settledOn(3), 0, [line(5)], 0);
    expect(still && glidePoint(still, 0)).toEqual({ at: at(4), reached: 4, done: true });
  });

  it('jumps when too many fixes came at once (back from the background)', () => {
    const glide = nextGlide(settledOn(1), 0, [line(10)], 1000, 5);
    expect(glide && glidePoint(glide, 0)).toEqual({ at: at(9), reached: 9, done: true });
    expect(nextGlide(settledOn(1), 0, [line(6)], 1000, 5)?.durationMs).toBe(1000);
  });

  it('starts over if the trail got shorter (another activity)', () => {
    const glide = nextGlide(settledOn(5), 0, [line(2)], 1000);
    expect(glide && glidePoint(glide, 0)).toEqual({ at: at(1), reached: 1, done: true });
  });

  it('has nothing for an empty trail', () => {
    expect(nextGlide(null, 0, [], 1000)).toBeNull();
  });
});

describe('trailUpTo', () => {
  it('cuts only the last line at the fix the dot passed', () => {
    const earlier = [at(20), at(21)];
    expect(trailUpTo([earlier, line(4)], 1)).toEqual([earlier, [at(0), at(1)]]);
  });
});
