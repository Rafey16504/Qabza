import { describe, expect, it } from 'vitest';

import { activityTypeSchema, trailPointSchema } from './trailPoint';

const valid = {
  tsMs: 1_764_500_000_000,
  lat: 31.5204,
  lng: 74.3587,
  accuracyM: 5,
  speedMps: 2.8,
  mocked: false,
};

describe('trailPointSchema', () => {
  it('accepts a valid point', () => {
    expect(trailPointSchema.parse(valid)).toEqual(valid);
  });

  it('accepts null accuracy and speed (not every fix reports them)', () => {
    const point = { ...valid, accuracyM: null, speedMps: null };
    expect(trailPointSchema.safeParse(point).success).toBe(true);
  });

  it.each([
    ['latitude out of range', { lat: 91 }],
    ['longitude out of range', { lng: -181 }],
    ['negative accuracy', { accuracyM: -1 }],
    ['negative speed', { speedMps: -0.1 }],
    ['fractional timestamp', { tsMs: 1.5 }],
  ])('rejects %s', (_label, patch) => {
    expect(trailPointSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it('rejects unknown keys', () => {
    expect(trailPointSchema.safeParse({ ...valid, altitude: 200 }).success).toBe(false);
  });
});

describe('activityTypeSchema', () => {
  it('only allows walk, run, hybrid and cycle', () => {
    expect(activityTypeSchema.options).toEqual(['walk', 'run', 'hybrid', 'cycle']);
    expect(activityTypeSchema.safeParse('drive').success).toBe(false);
  });
});
