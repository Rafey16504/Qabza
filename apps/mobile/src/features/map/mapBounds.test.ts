import { describe, expect, it } from 'vitest';

import { boundsOf } from './mapBounds';

describe('boundsOf', () => {
  it('is null without points', () => {
    expect(boundsOf([])).toBeNull();
  });

  it('wraps every point', () => {
    expect(
      boundsOf([
        { latitude: 31.5, longitude: 74.3 },
        { latitude: 31.52, longitude: 74.28 },
        { latitude: 31.51, longitude: 74.33 },
      ]),
    ).toEqual({ west: 74.28, south: 31.5, east: 74.33, north: 31.52 });
  });

  it('grows a single point to a minimum span', () => {
    const b = boundsOf([{ latitude: 31.5, longitude: 74.3 }]);
    expect(b?.east).toBeCloseTo(74.301);
    expect(b?.west).toBeCloseTo(74.299);
    expect(b?.north).toBeCloseTo(31.501);
  });
});
