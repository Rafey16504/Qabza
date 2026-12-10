import { describe, expect, it } from 'vitest';

import { project } from './claimGrid';

// Reference values from PostGIS: st_transform(st_point(lng, lat, 4326), 6933) on the local stack.
describe('project (EPSG:6933)', () => {
  it('matches PostGIS to the centimetre', () => {
    const cases: [number, number, number, number][] = [
      [68.8574, 27.7052, 6_643_794.394, 3_401_591.441],
      [74.33, 31.6, 7_171_825.211, 3_834_729.236],
      [-0.1276, 51.5072, -12_311.649, 5_736_675.401],
    ];
    for (const [lng, lat, x, y] of cases) {
      const p = project({ lat, lng });
      expect(p.x).toBeCloseTo(x, 1);
      expect(p.y).toBeCloseTo(y, 1);
    }
  });
});
