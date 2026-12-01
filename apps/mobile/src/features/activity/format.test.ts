import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { formatDistance, formatDuration, formatPace, formatSpeed } from './format';

describe('formatDistance', () => {
  it('shows whole metres under 1 km and truncated km after', () => {
    expect(formatDistance(0, en.units)).toEqual({ value: '0', unit: 'm', spoken: '0 metres' });
    expect(formatDistance(999.9, en.units)).toMatchObject({ value: '999', unit: 'm' });
    expect(formatDistance(1000, en.units)).toMatchObject({ value: '1.00', unit: 'km' });
    expect(formatDistance(12_349, en.units)).toEqual({
      value: '12.34',
      unit: 'km',
      spoken: '12.34 kilometres',
    });
    expect(formatDistance(123_456, en.units)).toMatchObject({ value: '123.45', unit: 'km' });
  });

  it('keeps Western digits and uses Urdu units in Urdu', () => {
    expect(formatDistance(12_349, ur.units)).toMatchObject({ value: '12.34', unit: 'کلومیٹر' });
  });
});

describe('formatDuration', () => {
  it('uses m:ss under an hour and h:mm:ss after', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65_999)).toBe('1:05');
    expect(formatDuration(3_600_000)).toBe('1:00:00');
    expect(formatDuration(37_329_000)).toBe('10:22:09');
  });

  it('clamps negative time to zero', () => {
    expect(formatDuration(-5000)).toBe('0:00');
  });
});

describe('formatPace', () => {
  it('formats seconds per km as m:ss', () => {
    expect(formatPace(330)).toBe('5:30');
    expect(formatPace(359.6)).toBe('6:00');
  });

  it('shows dashes when unknown or absurdly slow', () => {
    expect(formatPace(null)).toBe('--:--');
    expect(formatPace(Infinity)).toBe('--:--');
    expect(formatPace(100 * 60)).toBe('--:--');
  });
});

describe('formatSpeed', () => {
  it('keeps one decimal, dashes when unknown', () => {
    expect(formatSpeed(18.44)).toBe('18.4');
    expect(formatSpeed(null)).toBe('--');
  });
});
