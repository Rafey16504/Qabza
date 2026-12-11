import { describe, expect, it } from 'vitest';

import type { StatPoint } from './stats';
import { isTooShort } from './tooShort';

/** A walk north at 2 m/s, one fix a second. */
const walk = (metres: number, accuracyM = 5): StatPoint[] =>
  Array.from({ length: metres / 2 + 1 }, (_, i) => ({
    segment: 0,
    tsMs: i * 1000,
    lat: 31.5 + (i * 2) / 111_195,
    lng: 74.3,
    accuracyM,
  }));

describe('isTooShort', () => {
  it('is an accidental start, standing around, or a few steps', () => {
    expect(isTooShort([], 'walk')).toBe(true);
    expect(isTooShort(walk(0), 'walk')).toBe(true);
    expect(isTooShort(walk(30), 'walk')).toBe(true);
  });

  it('is not a walk past the minimum', () => {
    expect(isTooShort(walk(60), 'walk')).toBe(false);
    expect(isTooShort(walk(2000), 'walk')).toBe(false);
  });

  it('goes by the distance on screen when the claim still counts a little less', () => {
    // Poor accuracy: the claim drops steps inside the accuracy radius, the screen shows the full distance.
    const points = walk(56, 14);
    expect(isTooShort(points, 'walk')).toBe(false);
  });
});
