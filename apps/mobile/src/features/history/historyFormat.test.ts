import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { formatActivityDate, formatTotalDistance } from './historyFormat';

describe('formatTotalDistance', () => {
  it('scales from metres to grouped kilometres, floored', () => {
    expect(formatTotalDistance(0, en.units)).toBe('0 m');
    expect(formatTotalDistance(999.9, en.units)).toBe('999 m');
    expect(formatTotalDistance(12_345, en.units)).toBe('12.34 km');
    expect(formatTotalDistance(1_234_567, en.units)).toBe('1,234.5 km');
    expect(formatTotalDistance(98_765_432, en.units)).toBe('98,765 km');
  });

  it('never shows a negative or non-number distance', () => {
    expect(formatTotalDistance(-1, en.units)).toBe('0 m');
    expect(formatTotalDistance(Number.POSITIVE_INFINITY, en.units)).toBe('0 m');
  });
});

describe('formatActivityDate', () => {
  // Local-time constructors, so the test passes in any time zone.
  const now = new Date(2026, 10, 3, 12, 0).getTime();

  it('names today and yesterday', () => {
    expect(formatActivityDate(new Date(2026, 10, 3, 8, 5).getTime(), now, en.dates)).toBe(
      'Today, 08:05',
    );
    expect(formatActivityDate(new Date(2026, 10, 2, 18, 30).getTime(), now, en.dates)).toBe(
      'Yesterday, 18:30',
    );
  });

  it('uses day and month this year, and the year otherwise', () => {
    expect(formatActivityDate(new Date(2026, 10, 1, 7, 0).getTime(), now, en.dates)).toBe(
      'Sun 1 Nov, 07:00',
    );
    expect(formatActivityDate(new Date(2025, 11, 31, 7, 0).getTime(), now, en.dates)).toBe(
      '31 Dec 2025',
    );
  });

  it('handles yesterday across a month boundary', () => {
    const first = new Date(2026, 11, 1, 9, 0).getTime();
    expect(formatActivityDate(new Date(2026, 10, 30, 21, 0).getTime(), first, en.dates)).toBe(
      'Yesterday, 21:00',
    );
  });
});

describe('Urdu dates', () => {
  const now = new Date(2026, 10, 3, 12, 0).getTime();

  it('uses Urdu day and month names around Western digits', () => {
    expect(formatActivityDate(new Date(2026, 10, 3, 8, 5).getTime(), now, ur.dates)).toBe(
      'آج، 08:05',
    );
    expect(formatActivityDate(new Date(2026, 10, 1, 7, 0).getTime(), now, ur.dates)).toBe(
      'اتوار 1 نومبر، 07:00',
    );
    expect(formatTotalDistance(12_345, ur.units)).toBe('12.34 کلومیٹر');
  });
});
