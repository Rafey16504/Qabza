import { describe, expect, it } from 'vitest';

import { centerOf, circleRing } from './circle';

// Haversine, independent of the implementation.
function distanceM([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]): number {
  const r = 6_371_008.8;
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

describe('circleRing', () => {
  const center = { latitude: 31.52, longitude: 74.35 };

  it('is closed and has steps + 1 positions', () => {
    const ring = circleRing(center, 200, 32);
    expect(ring).toHaveLength(33);
    expect(ring[32]).toEqual(ring[0]);
  });

  it('puts every position at the radius', () => {
    for (const p of circleRing(center, 500)) {
      expect(distanceM([74.35, 31.52], p)).toBeCloseTo(500, 3);
    }
  });

  it('starts due north', () => {
    const [first] = circleRing(center, 1000);
    expect(first?.[0]).toBeCloseTo(74.35, 9);
    expect(first?.[1]).toBeGreaterThan(31.52);
  });
});

describe('centerOf', () => {
  it('is the middle of the box', () => {
    expect(centerOf({ west: 74, south: 31, east: 75, north: 32 })).toEqual({
      latitude: 31.5,
      longitude: 74.5,
    });
  });
});
