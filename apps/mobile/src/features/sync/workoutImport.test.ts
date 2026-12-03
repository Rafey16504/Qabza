import { maxUploadPoints } from '@qabza/shared';
import { describe, expect, it } from 'vitest';

import {
  decideWorkout,
  healthKitAppId,
  importName,
  importUpload,
  overlaps,
  routeToPoints,
  skipReasonForError,
} from './workoutImport';
import type { RouteFix, Workout } from './workoutSource';

const t0 = 1_764_500_000_000;
const garmin = 'com.garmin.android.apps.connectmobile';
const trusted = new Set([garmin]);
const fix = (i: number): RouteFix => ({
  tsMs: t0 + i * 1000,
  lat: 31.5 + i * 0.0001,
  lng: 74.3,
  accuracyM: null,
});
const fixes = Array.from({ length: 30 }, (_, i) => fix(i));
const workout = (patch: Partial<Workout> = {}): Workout => ({
  recordId: 'rec-1',
  appId: garmin,
  type: 'run',
  startedAtMs: t0,
  endedAtMs: t0 + 29_000,
  title: 'Morning Run',
  route: { kind: 'fixes', fixes },
  ...patch,
});

describe('overlaps', () => {
  it('counts shared time, not touching ends', () => {
    expect(overlaps({ startMs: 0, endMs: 10 }, { startMs: 5, endMs: 15 })).toBe(true);
    expect(overlaps({ startMs: 0, endMs: 10 }, { startMs: 10, endMs: 15 })).toBe(false);
  });
});

describe('routeToPoints', () => {
  it('orders, drops repeats and fixes outside the workout, never mocked, one segment', () => {
    const points = routeToPoints([fix(2), fix(1), fix(1), fix(40), fix(-1)], {
      startMs: t0,
      endMs: t0 + 29_000,
    });
    expect(points.map((p) => p.tsMs)).toEqual([t0 + 1000, t0 + 2000]);
    expect(points.every((p) => !p.mocked && p.segment === 0 && p.speedMps === null)).toBe(true);
  });

  it('thins a long route to the upload limit, keeping both ends', () => {
    const long = Array.from({ length: maxUploadPoints * 2 + 1 }, (_, i) => fix(i));
    const points = routeToPoints(long, { startMs: t0, endMs: t0 + long.length * 1000 });
    expect(points).toHaveLength(maxUploadPoints);
    expect(points[0]?.tsMs).toBe(t0);
    expect(points.at(-1)?.tsMs).toBe(t0 + (long.length - 1) * 1000);
  });
});

describe('decideWorkout', () => {
  it('ignores anything that is not a walk, run or ride', () => {
    expect(decideWorkout(workout({ type: null }), trusted, [])).toEqual({ kind: 'ignore' });
  });

  it('skips apps off the trusted list before anything else', () => {
    expect(
      decideWorkout(
        workout({ appId: 'com.example.fakegps', route: { kind: 'needsConsent' } }),
        trusted,
        [],
      ),
    ).toEqual({ kind: 'skip', reason: 'untrusted_app' });
  });

  it('skips a workout overlapping an activity on this phone', () => {
    expect(decideWorkout(workout(), trusted, [{ startMs: t0 + 5000, endMs: t0 + 60_000 }])).toEqual(
      {
        kind: 'skip',
        reason: 'already_recorded',
      },
    );
  });

  it('asks for the route only when the store needs consent', () => {
    expect(decideWorkout(workout({ route: { kind: 'needsConsent' } }), trusted, [])).toEqual({
      kind: 'needsRoute',
    });
    expect(decideWorkout(workout({ route: { kind: 'none' } }), trusted, [])).toEqual({
      kind: 'skip',
      reason: 'no_route',
    });
  });

  it('uses a route shared after asking', () => {
    const decision = decideWorkout(
      workout({ route: { kind: 'needsConsent' } }),
      trusted,
      [],
      fixes,
    );
    expect(decision.kind).toBe('upload');
  });

  it('skips a route with fewer than two usable fixes', () => {
    expect(
      decideWorkout(workout({ route: { kind: 'fixes', fixes: [fix(1)] } }), trusted, []),
    ).toEqual({
      kind: 'skip',
      reason: 'no_route',
    });
  });
});

describe('importUpload', () => {
  it('builds a valid upload with the source app', () => {
    const decision = decideWorkout(workout(), trusted, []);
    if (decision.kind !== 'upload') throw new Error('expected an upload');
    const upload = importUpload(
      workout(),
      decision,
      '0b8f3c2e-5d1a-4c3b-9f6e-2a7d8e9f0a1b',
      'health_connect',
      'Morning Run',
    );
    expect(upload?.source).toEqual({ kind: 'health_connect', app: garmin });
    expect(upload?.points).toHaveLength(30);
    expect(upload?.motion).toBeUndefined();
  });

  it('builds a HealthKit upload under its own source', () => {
    const decision = decideWorkout(workout(), trusted, []);
    if (decision.kind !== 'upload') throw new Error('expected an upload');
    const upload = importUpload(
      { ...workout(), appId: 'com.strava.stravaride' },
      decision,
      '0b8f3c2e-5d1a-4c3b-9f6e-2a7d8e9f0a1b',
      'healthkit',
      'Morning Run',
    );
    expect(upload?.source).toEqual({ kind: 'healthkit', app: 'com.strava.stravaride' });
  });

  it('returns null for a workout the shared rules refuse', () => {
    const decision = decideWorkout(workout(), trusted, []);
    if (decision.kind !== 'upload') throw new Error('expected an upload');
    expect(importUpload(workout(), decision, 'not-a-uuid', 'health_connect', 'Run')).toBeNull();
  });
});

describe('importName', () => {
  it('keeps a usable title, else the fallback', () => {
    expect(importName('  Lunch Ride ', 'Afternoon ride')).toBe('Lunch Ride');
    expect(importName('   ', 'Afternoon ride')).toBe('Afternoon ride');
    expect(importName(null, 'Afternoon ride')).toBe('Afternoon ride');
    expect(importName('x'.repeat(81), 'Afternoon ride')).toBe('Afternoon ride');
  });
});

describe('skipReasonForError', () => {
  it('maps an overlap, a refusal, and leaves the rest to retry', () => {
    expect(skipReasonForError({ code: '23P01' })).toBe('already_recorded');
    expect(skipReasonForError({ code: '22023' })).toBe('invalid');
    expect(skipReasonForError(new TypeError('Network request failed'))).toBeNull();
  });
});

describe('healthKitAppId', () => {
  it('names every Apple Watch as one app and keeps other bundle ids', () => {
    expect(healthKitAppId('com.apple.health.6B1D2C4A-0E5F-4A8B-9C7D-1E2F3A4B5C6D')).toBe(
      'com.apple.health',
    );
    expect(healthKitAppId('com.garmin.connect.mobile')).toBe('com.garmin.connect.mobile');
    expect(healthKitAppId('com.apple.healthy')).toBe('com.apple.healthy');
  });
});
