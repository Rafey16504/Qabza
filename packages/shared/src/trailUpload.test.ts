import { describe, expect, it } from 'vitest';

import { maxUploadPoints, trailUploadSchema, type UploadPoint } from './trailUpload';

const t0 = 1_764_500_000_000;
const point = (i: number, segment = 0): UploadPoint => ({
  tsMs: t0 + 1000 * (i + 1),
  lat: 31.5 + i * 0.0001,
  lng: 74.3,
  accuracyM: 5,
  speedMps: 1.2,
  mocked: false,
  segment,
});
const valid = {
  clientId: '0b8f3c2e-5d1a-4c3b-9f6e-2a7d8e9f0a1b',
  type: 'run',
  startedAtMs: t0,
  endedAtMs: t0 + 60_000,
  points: [point(0), point(1), point(2, 1)],
};

describe('trailUploadSchema', () => {
  it('accepts a valid upload (a single-fix segment is fine if another segment has two)', () => {
    expect(trailUploadSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ['a non-uuid client id', { clientId: 'local-1' }],
    ['an unknown activity type', { type: 'drive' }],
    ['an end before the start', { endedAtMs: t0 - 1 }],
    ['a single fix', { points: [point(0)] }],
    ['no segment with two fixes', { points: [point(0, 0), point(1, 1)] }],
    ['fixes out of time order', { points: [point(1), point(0)] }],
    ['a repeated timestamp', { points: [point(0), point(0)] }],
    ['a segment going back', { points: [point(0, 1), point(1, 1), point(2, 0)] }],
    ['a fix before the start', { startedAtMs: t0 + 1500 }],
    ['a fix after the end', { endedAtMs: t0 + 2500 }],
    ['a negative segment', { points: [point(0, -1), point(1, -1)] }],
    ['an unknown key', { runtimeId: 'abc' }],
    ['a hint for a missing segment', { motion: [{ segment: 4, kind: 'foot' }] }],
    [
      'two hints for one segment',
      {
        motion: [
          { segment: 0, kind: 'foot' },
          { segment: 0, kind: 'vehicle' },
        ],
      },
    ],
    ['an unknown motion kind', { motion: [{ segment: 0, kind: 'bus' }] }],
    ['a blank name', { name: '   ' }],
    ['a name over 80 characters', { name: 'x'.repeat(81) }],
    ['a note over 500 characters', { note: 'x'.repeat(501) }],
    ['an unknown import source', { source: { kind: 'strava', app: 'com.strava' } }],
    ['an import with no app', { source: { kind: 'health_connect', app: '' } }],
    [
      'an import with motion hints',
      {
        source: { kind: 'health_connect', app: 'com.garmin.android.apps.connectmobile' },
        motion: [{ segment: 0, kind: 'foot' }],
      },
    ],
    ['zero steps', { steps: 0 }],
    ['fractional steps', { steps: 10.5 }],
    ['too many steps', { steps: 200_001 }],
    ['steps on a ride', { type: 'cycle', steps: 100 }],
    [
      'an import with steps',
      { source: { kind: 'healthkit', app: 'com.apple.health' }, steps: 100 },
    ],
  ])('rejects %s', (_label, patch) => {
    expect(trailUploadSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it('accepts a step total on foot', () => {
    expect(trailUploadSchema.parse({ ...valid, type: 'hybrid', steps: 4210 }).steps).toBe(4210);
  });

  it('accepts motion hints, a name and a note (trimmed)', () => {
    const parsed = trailUploadSchema.parse({
      ...valid,
      motion: [
        { segment: 0, kind: 'foot' },
        { segment: 1, kind: 'vehicle' },
      ],
      name: '  Evening run ',
      note: '',
    });
    expect(parsed.name).toBe('Evening run');
    expect(parsed.note).toBe('');
    expect(parsed.motion).toHaveLength(2);
  });

  it('accepts an import source', () => {
    const source = { kind: 'health_connect', app: 'com.garmin.android.apps.connectmobile' };
    expect(trailUploadSchema.parse({ ...valid, source }).source).toEqual(source);
  });

  it('caps the point count', () => {
    const points = Array.from({ length: maxUploadPoints + 1 }, (_, i) => point(i));
    const result = trailUploadSchema.safeParse({
      ...valid,
      endedAtMs: t0 + 1000 * (points.length + 1),
      points,
    });
    expect(result.success).toBe(false);
  });
});
