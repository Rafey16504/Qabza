import { describe, expect, it } from 'vitest';

import { findGaps, interruptedAt, isGpsLost } from './gapDetector';
import { recorderConfig } from './recorderConfig';

const { gpsLostAfterMs, firstFixGraceMs, interruptedAfterMs } = recorderConfig;

describe('isGpsLost', () => {
  const run = { recording: true, runStartedAtMs: 0 };

  it('is false while fixes keep arriving', () => {
    expect(isGpsLost({ ...run, lastFixAtMs: 100_000 }, 100_000 + gpsLostAfterMs)).toBe(false);
  });

  it('turns true once no fix has arrived for longer than the threshold', () => {
    expect(isGpsLost({ ...run, lastFixAtMs: 100_000 }, 100_001 + gpsLostAfterMs)).toBe(true);
  });

  it('waits the first-fix grace before the first fix of a run', () => {
    expect(isGpsLost({ ...run, lastFixAtMs: null }, firstFixGraceMs)).toBe(false);
    expect(isGpsLost({ ...run, lastFixAtMs: null }, firstFixGraceMs + 1)).toBe(true);
  });

  it('treats a fix from before the last resume as no fix yet', () => {
    const resumed = { recording: true, runStartedAtMs: 500_000, lastFixAtMs: 100_000 };
    expect(isGpsLost(resumed, 500_000 + gpsLostAfterMs + 1)).toBe(false);
    expect(isGpsLost(resumed, 500_000 + firstFixGraceMs + 1)).toBe(true);
  });

  it('is never lost while paused or idle', () => {
    expect(isGpsLost({ recording: false, runStartedAtMs: null, lastFixAtMs: 0 }, 10_000_000)).toBe(
      false,
    );
  });
});

describe('interruptedAt', () => {
  const base = { runStartedAtMs: 0, lastFixBeforeMs: null, resumedAtMs: 1_000, lastFixMs: 600_000 };

  it('is null while the runtime that started the run keeps storing fixes', () => {
    expect(interruptedAt(base, 600_000 + interruptedAfterMs)).toBeNull();
  });

  it('is null after a quick handover between runtimes (JS reload, swipe-away)', () => {
    const quick = { ...base, lastFixBeforeMs: 300_000, resumedAtMs: 302_000 };
    expect(interruptedAt(quick, 601_000)).toBeNull();
  });

  it('returns the last fix before a long silent handover (app killed, engine restarted at launch)', () => {
    const killed = { ...base, lastFixBeforeMs: 300_000, resumedAtMs: 301_000 + interruptedAfterMs };
    expect(interruptedAt(killed, 601_000)).toBe(300_000);
  });

  it('returns the newest fix when nothing has arrived since for too long (engine dead)', () => {
    expect(interruptedAt(base, 600_001 + interruptedAfterMs)).toBe(600_000);
  });

  it('uses the first-fix grace when the run has no fix at all', () => {
    const none = { runStartedAtMs: 0, lastFixBeforeMs: null, resumedAtMs: null, lastFixMs: null };
    const limit = firstFixGraceMs + interruptedAfterMs;
    expect(interruptedAt(none, limit)).toBeNull();
    expect(interruptedAt(none, limit + 1)).toBe(0);
  });

  it('is null without a running stretch (paused)', () => {
    expect(interruptedAt({ ...base, runStartedAtMs: null }, 1e9)).toBeNull();
  });
});

describe('findGaps', () => {
  it('finds nothing in a steady 1 s trail', () => {
    const points = Array.from({ length: 100 }, (_, i) => ({ segment: 0, tsMs: i * 1000 }));
    expect(findGaps(points)).toEqual([]);
  });

  it('reports a silence longer than the threshold', () => {
    const points = [
      { segment: 0, tsMs: 0 },
      { segment: 0, tsMs: 1000 },
      { segment: 0, tsMs: 61_000 },
      { segment: 0, tsMs: 62_000 },
    ];
    expect(findGaps(points)).toEqual([{ fromTsMs: 1000, toTsMs: 61_000, durationMs: 60_000 }]);
  });

  it('does not count a silence of exactly the threshold', () => {
    const points = [
      { segment: 0, tsMs: 0 },
      { segment: 0, tsMs: gpsLostAfterMs },
    ];
    expect(findGaps(points)).toEqual([]);
  });

  it('ignores the silence across a pause', () => {
    const points = [
      { segment: 0, tsMs: 0 },
      { segment: 1, tsMs: 600_000 },
    ];
    expect(findGaps(points)).toEqual([]);
  });

  it('handles empty and single-point trails', () => {
    expect(findGaps([])).toEqual([]);
    expect(findGaps([{ segment: 0, tsMs: 0 }])).toEqual([]);
  });
});
