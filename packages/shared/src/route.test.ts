import { describe, expect, it } from 'vitest';

import { routeInputSchema, routeMaxPoints, routePathSchema } from './route';

const base = {
  name: ' Canal loop ',
  activityType: 'walk',
  snapped: true,
  path: [
    [74.3, 31.5],
    [74.31, 31.5],
  ],
};

describe('routeInputSchema', () => {
  it('accepts a named two-point line and trims the name', () => {
    expect(routeInputSchema.parse(base).name).toBe('Canal loop');
  });

  it.each([
    ['blank name', { name: '  ' }],
    ['long name', { name: 'x'.repeat(81) }],
    ['unknown type', { activityType: 'drive' }],
    ['one point', { path: [[74.3, 31.5]] }],
    [
      'lat/lng swapped off the globe',
      {
        path: [
          [31.5, 174.3],
          [31.5, 190],
        ],
      },
    ],
    ['extra field', { owner: 'x' }],
  ])('refuses %s', (_case, change) => {
    expect(routeInputSchema.safeParse({ ...base, ...change }).success).toBe(false);
  });
});

describe('routePathSchema', () => {
  it('caps the number of points', () => {
    const point: [number, number] = [74.3, 31.5];
    expect(
      routePathSchema.safeParse(Array.from({ length: routeMaxPoints }, () => point)).success,
    ).toBe(true);
    expect(
      routePathSchema.safeParse(Array.from({ length: routeMaxPoints + 1 }, () => point)).success,
    ).toBe(false);
  });
});
