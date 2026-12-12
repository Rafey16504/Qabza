import { describe, expect, it } from 'vitest';

import { recorderConfig } from './recorderConfig';
import {
  activeElapsedMs,
  createDistanceMeter,
  haversineM,
  jitterRadiusM,
  paceSPerKm,
  speedKmh,
  trailDistanceM,
  type StatPoint,
} from './stats';

// ~0.0009° of latitude is ~100 m anywhere on Earth.
const latPer100M = 100 / 111_195;
const origin = { lat: 31.5497, lng: 74.3436 };

/** A walk north in 10 m steps every `stepS` seconds. */
function walkNorth(steps: number, stepS: number, extra: Partial<StatPoint> = {}): StatPoint[] {
  return Array.from({ length: steps + 1 }, (_, i) => ({
    segment: 0,
    tsMs: i * stepS * 1000,
    lat: origin.lat + (i * latPer100M) / 10,
    lng: origin.lng,
    accuracyM: 5,
    ...extra,
  }));
}

describe('haversineM', () => {
  it('measures ~100 m for 0.0009° of latitude', () => {
    expect(haversineM(origin, { ...origin, lat: origin.lat + latPer100M })).toBeCloseTo(100, 0);
  });

  it('is zero for the same point', () => {
    expect(haversineM(origin, origin)).toBe(0);
  });
});

describe('trailDistanceM', () => {
  it('sums a straight walk', () => {
    expect(trailDistanceM(walkNorth(10, 10), 'walk')).toBeCloseTo(100, 0);
  });

  it('is the same fed one fix at a time (the background task)', () => {
    const points = [...walkNorth(10, 10), ...walkNorth(5, 10, { segment: 1 })];
    const meter = createDistanceMeter('walk');
    for (const point of points) meter.add([point]);
    expect(meter.add([])).toBeCloseTo(trailDistanceM(points, 'walk'), 6);
  });

  it('returns 0 for no points or a single point', () => {
    expect(trailDistanceM([], 'run')).toBe(0);
    expect(trailDistanceM(walkNorth(0, 1), 'run')).toBe(0);
  });

  it('drops fixes worse than the accuracy cutoff, and fixes with unknown accuracy', () => {
    const points = walkNorth(10, 10).map((p, i) =>
      i === 5 ? { ...p, accuracyM: recorderConfig.displayAccuracyCutoffM + 1 } : p,
    );
    // Dropping a middle fix on a straight line keeps the total; dropping every fix leaves nothing.
    expect(trailDistanceM(points, 'walk')).toBeCloseTo(100, 0);
    expect(trailDistanceM(walkNorth(10, 10, { accuracyM: null }), 'walk')).toBe(0);
    expect(trailDistanceM(walkNorth(10, 10, { accuracyM: 80 }), 'walk')).toBe(0);
  });

  it('counts nothing for Wi-Fi / cell hops while the phone lies still (S22 indoors, 2026-12-12)', () => {
    // Hops 2-7 m around one spot (up to 14 m apart) every 5 s, at the ~17 m accuracy such fixes report.
    const resting = Array.from({ length: 40 }, (_, i) => {
      const angle = i * 2.4;
      const radiusM = 2 + ((i * 5) % 6);
      return {
        segment: 0,
        tsMs: i * 5000,
        lat: origin.lat + (radiusM * Math.sin(angle)) / 111_195,
        lng:
          origin.lng +
          (radiusM * Math.cos(angle)) / (111_195 * Math.cos((origin.lat * Math.PI) / 180)),
        accuracyM: 17,
      };
    });
    expect(trailDistanceM(resting, 'walk')).toBe(0);
  });

  it('still counts a walk when its fixes are only roughly accurate', () => {
    // 10 m steps under a 12 m radius: every other fix is skipped, the distance still adds up.
    expect(trailDistanceM(walkNorth(10, 10, { accuracyM: 12 }), 'walk')).toBeCloseTo(100, 0);
  });

  it('ignores standing-still jitter within the jitter radius', () => {
    const jitter = Array.from({ length: 60 }, (_, i) => ({
      segment: 0,
      tsMs: i * 1000,
      lat: origin.lat + (i % 2 === 0 ? 0 : 1.5 / 111_195),
      lng: origin.lng,
      accuracyM: 5,
    }));
    expect(trailDistanceM(jitter, 'walk')).toBe(0);
  });

  it('adds nothing across a pause (segment change)', () => {
    const before = walkNorth(5, 10);
    const after = walkNorth(5, 10).map((p) => ({
      ...p,
      segment: 1,
      tsMs: p.tsMs + 600_000,
      lat: p.lat + 10 * latPer100M, // resumed 1 km further on
    }));
    expect(trailDistanceM([...before, ...after], 'walk')).toBeCloseTo(100, 0);
  });

  it('skips an impossible jump but keeps counting afterwards', () => {
    const points = walkNorth(10, 10);
    const teleport = points.map((p, i) => (i >= 5 ? { ...p, lat: p.lat + 50 * latPer100M } : p));
    // 5 km in 10 s is far above any max speed: steps 0→4 (40 m) and 5→10 (50 m) count, the jump doesn't.
    expect(trailDistanceM(teleport, 'cycle')).toBeCloseTo(90, 0);
  });

  it('uses the per-type speed cap: a 15 m/s stretch counts for cycling, not walking', () => {
    const fast = walkNorth(10, 10 / 15);
    expect(trailDistanceM(fast, 'cycle')).toBeCloseTo(100, 0);
    expect(trailDistanceM(fast, 'walk')).toBe(0);
  });
});

describe('jitterRadiusM', () => {
  it('is the accuracy, clamped to the server range, widest when unknown', () => {
    expect(jitterRadiusM(8)).toBe(8);
    expect(jitterRadiusM(1)).toBe(recorderConfig.jitterMinRadiusM);
    expect(jitterRadiusM(40)).toBe(recorderConfig.jitterMaxRadiusM);
    expect(jitterRadiusM(null)).toBe(recorderConfig.jitterMaxRadiusM);
  });
});

describe('activeElapsedMs', () => {
  it('adds the running stretch to banked time', () => {
    expect(activeElapsedMs({ activeMs: 60_000, runStartedAtMs: 1_000 }, 31_000)).toBe(90_000);
  });

  it('is just the banked time while paused', () => {
    expect(activeElapsedMs({ activeMs: 60_000, runStartedAtMs: null }, 999_999)).toBe(60_000);
  });

  it('never goes negative if the clock moves back', () => {
    expect(activeElapsedMs({ activeMs: 0, runStartedAtMs: 10_000 }, 5_000)).toBe(0);
  });
});

describe('pace and speed', () => {
  it('computes 5:00 /km and 12 km/h for 1 km in 5 minutes', () => {
    expect(paceSPerKm(1000, 300_000)).toBe(300);
    expect(speedKmh(1000, 300_000)).toBe(12);
  });

  it('stays null under the minimum distance or with no time', () => {
    expect(paceSPerKm(recorderConfig.paceMinDistanceM - 1, 60_000)).toBeNull();
    expect(speedKmh(1000, 0)).toBeNull();
  });
});
