import { describe, expect, it } from 'vitest';

import { activityTypeLabel, formatActivityDate, formatTotalDistance } from './historyFormat';

describe('formatTotalDistance', () => {
  it('scales from metres to grouped kilometres, floored', () => {
    expect(formatTotalDistance(0)).toBe('0 m');
    expect(formatTotalDistance(999.9)).toBe('999 m');
    expect(formatTotalDistance(12_345)).toBe('12.34 km');
    expect(formatTotalDistance(1_234_567)).toBe('1,234.5 km');
    expect(formatTotalDistance(98_765_432)).toBe('98,765 km');
  });

  it('never shows a negative or non-number distance', () => {
    expect(formatTotalDistance(-1)).toBe('0 m');
    expect(formatTotalDistance(Number.POSITIVE_INFINITY)).toBe('0 m');
  });
});

describe('formatActivityDate', () => {
  // Local-time constructors, so the test passes in any time zone.
  const now = new Date(2026, 10, 3, 12, 0).getTime();

  it('names today and yesterday', () => {
    expect(formatActivityDate(new Date(2026, 10, 3, 8, 5).getTime(), now)).toBe('Today, 08:05');
    expect(formatActivityDate(new Date(2026, 10, 2, 18, 30).getTime(), now)).toBe(
      'Yesterday, 18:30',
    );
  });

  it('uses day and month this year, and the year otherwise', () => {
    expect(formatActivityDate(new Date(2026, 10, 1, 7, 0).getTime(), now)).toBe('Sun 1 Nov, 07:00');
    expect(formatActivityDate(new Date(2025, 11, 31, 7, 0).getTime(), now)).toBe('31 Dec 2025');
  });

  it('handles yesterday across a month boundary', () => {
    const first = new Date(2026, 11, 1, 9, 0).getTime();
    expect(formatActivityDate(new Date(2026, 10, 30, 21, 0).getTime(), first)).toBe(
      'Yesterday, 21:00',
    );
  });
});

describe('activityTypeLabel', () => {
  it('calls cycling a ride', () => {
    expect(activityTypeLabel('cycle')).toBe('Ride');
  });
});
