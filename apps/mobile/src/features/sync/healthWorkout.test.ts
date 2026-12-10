import { describe, expect, it } from 'vitest';

import { recorderConfig } from '@/features/activity/recorderConfig';
import type { LocalActivity, StoredPoint } from '@/features/activity/types';

import { canWriteToHealth, toHealthWorkout } from './healthWorkout';
import { isQabzaWorkout } from './workoutImport';

const t0 = 1_764_500_000_000;
const finished: LocalActivity = {
  id: 'local-1',
  type: 'walk',
  status: 'finished',
  startedAtMs: t0,
  endedAtMs: t0 + 60_000,
  activeMs: 60_000,
  runStartedAtMs: null,
  segment: 0,
  name: 'Morning walk',
  steps: null,
};
const point = (i: number, patch: Partial<StoredPoint> = {}): StoredPoint => ({
  id: i + 1,
  segment: 0,
  tsMs: t0 + i * 5000,
  lat: 31.5 + i * 0.0001,
  lng: 74.3,
  accuracyM: 5,
  speedMps: 1.4,
  mocked: false,
  ...patch,
});
const points = Array.from({ length: 12 }, (_, i) => point(i));

describe('toHealthWorkout', () => {
  it('builds a recorder workout with its route and distance', () => {
    const workout = toHealthWorkout(finished, points);
    expect(workout).toMatchObject({ origin: 'recorder', clientId: 'local-1', type: 'walk' });
    expect(workout?.route).toHaveLength(12);
    expect(workout?.distanceM).toBeGreaterThan(100);
    expect(workout?.startedAtMs).toBe(t0);
    expect(workout?.endedAtMs).toBe(t0 + 60_000);
  });
  it('leaves out mocked fixes and the stale cached start fix', () => {
    const stale = point(0, { id: 99, tsMs: t0 - recorderConfig.staleFixToleranceMs - 1 });
    const workout = toHealthWorkout(finished, [stale, ...points, point(20, { mocked: true })]);
    expect(workout?.route).toHaveLength(12);
  });
  it('needs a finished activity with two fixes', () => {
    expect(toHealthWorkout({ ...finished, status: 'paused', endedAtMs: null }, points)).toBeNull();
    expect(toHealthWorkout(finished, points.slice(0, 1))).toBeNull();
  });
});

describe('the Health loop', () => {
  it('writes only recorder workouts', () => {
    expect(canWriteToHealth({ origin: 'recorder' })).toBe(true);
    expect(canWriteToHealth({ origin: 'healthkit' })).toBe(false);
  });
  it("never imports Qabza's own saved workouts", () => {
    expect(isQabzaWorkout('com.qabza.app')).toBe(true);
    expect(isQabzaWorkout('com.strava.stravaride')).toBe(false);
  });
});
