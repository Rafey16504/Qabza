import { describe, expect, it } from 'vitest';

import { periodRange } from './activityPeriod';

const now = new Date(2026, 11, 2, 18, 30).getTime();

describe('periodRange', () => {
  it('is open for any time', () => {
    expect(periodRange('any', now)).toEqual({ startedFromMs: null, startedBeforeMs: null });
  });

  it('starts the last 7 days at local midnight six days ago', () => {
    expect(periodRange('week', now).startedFromMs).toBe(new Date(2026, 10, 26).getTime());
  });

  it('crosses a month for the last 30 days', () => {
    expect(periodRange('month', now).startedFromMs).toBe(new Date(2026, 10, 3).getTime());
  });

  it('starts this year on 1 January', () => {
    expect(periodRange('year', now)).toEqual({
      startedFromMs: new Date(2026, 0, 1).getTime(),
      startedBeforeMs: null,
    });
  });
});
