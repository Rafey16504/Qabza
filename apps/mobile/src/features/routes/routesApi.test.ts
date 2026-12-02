import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import { parseProjection, parseRouteRows, routeErrorMessage } from './routesApi';

const row = {
  id: 'r1',
  name: 'Canal',
  activity_type: 'walk',
  snapped: true,
  distance_m: 950.5,
  loop_closed: false,
  created_at: '2026-12-01T10:00:00Z',
  path: {
    type: 'MultiLineString',
    coordinates: [
      [
        [74.3, 31.5],
        [74.31, 31.5],
      ],
    ],
  },
};

describe('parseRouteRows', () => {
  it('turns rows into routes with lat/lng lines', () => {
    const [route] = parseRouteRows([row]);
    expect(route).toMatchObject({
      id: 'r1',
      activityType: 'walk',
      snapped: true,
      distanceM: 950.5,
    });
    expect(route?.lines).toEqual([
      [
        { latitude: 31.5, longitude: 74.3 },
        { latitude: 31.5, longitude: 74.31 },
      ],
    ]);
    expect(route?.createdAtMs).toBe(Date.parse('2026-12-01T10:00:00Z'));
  });

  it('drops malformed rows', () => {
    expect(
      parseRouteRows([{ ...row, path: null }, { ...row, created_at: 'soon' }, row]),
    ).toHaveLength(1);
    expect(parseRouteRows(null)).toEqual([]);
  });
});

describe('parseProjection', () => {
  it('reads the single projection row', () => {
    expect(
      parseProjection([
        {
          distance_m: 950,
          covered_m2: 19_000,
          new_m2: 10_000,
          taken_m2: 5000,
          mine_m2: 4000,
          loop_area_m2: 0,
          loop_closed: false,
        },
      ]),
    ).toEqual({
      distanceM: 950,
      coveredM2: 19_000,
      newM2: 10_000,
      takenM2: 5000,
      mineM2: 4000,
      loopAreaM2: 0,
      loopClosed: false,
    });
  });

  it('returns null for nothing or a malformed row', () => {
    expect(parseProjection([])).toBeNull();
    expect(parseProjection([{ new_m2: -1 }])).toBeNull();
  });
});

describe('routeErrorMessage', () => {
  it.each([
    [{ code: '23514' }, en.routes.errors.tooMany],
    [{ code: '22023', hint: 'privacy_zones' }, en.routes.errors.inZones],
    [{ code: '22023' }, en.routes.errors.invalid],
    [{ code: '500' }, en.routes.errors.fallback],
    [new Error('offline'), en.routes.errors.fallback],
  ])('%o → message', (error, message) => {
    expect(routeErrorMessage(error, en)).toBe(message);
  });
});
