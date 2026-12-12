import { describe, expect, it } from 'vitest';

import { isStationary } from './stationary';
import type { StatPoint } from './stats';

const t0 = 1_764_500_000_000;
const fixes = (n: number, stepM: number, segment = 0): StatPoint[] =>
  Array.from({ length: n }, (_, i) => ({
    segment,
    tsMs: t0 + i * 1000,
    lat: 31.5 + (i * stepM) / 111_195,
    lng: 74.3,
    accuracyM: 5,
  }));
const recording = { recording: true, segment: 0, runStartedAtMs: t0 };
const now = t0 + 30_000;

describe('isStationary', () => {
  it('shows while the player stands still for the whole window', () => {
    expect(isStationary(fixes(31, 0.2), recording, now)).toBe(true);
  });

  it('shows while Wi-Fi / cell fixes hop over 10 m around a phone lying still', () => {
    const hops = fixes(31, 0).map((p, i) => ({
      ...p,
      lat: p.lat + (i % 2 === 0 ? -6 : 6) / 111_195,
      accuracyM: 17,
    }));
    expect(isStationary(hops, recording, now)).toBe(true);
  });

  it('hides once they move', () => {
    expect(isStationary(fixes(31, 1.5), recording, now)).toBe(false);
  });

  it('waits a full window after start, and never shows while paused', () => {
    expect(isStationary(fixes(10, 0), recording, t0 + 10_000)).toBe(false);
    expect(isStationary(fixes(31, 0), { ...recording, recording: false }, now)).toBe(false);
  });

  it('leaves no fixes (or only bad ones) to the GPS banner', () => {
    expect(isStationary([], recording, now)).toBe(false);
    const bad = fixes(31, 0).map((p) => ({ ...p, accuracyM: 80 }));
    expect(isStationary(bad, recording, now)).toBe(false);
  });

  it('only looks at the current segment', () => {
    expect(isStationary(fixes(31, 0, 0), { ...recording, segment: 1 }, now)).toBe(false);
  });
});
