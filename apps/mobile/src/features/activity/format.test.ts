import { describe, expect, it } from 'vitest';

import { formatArea, formatDistance, formatDuration, formatPace, formatSpeed } from './format';

describe('formatDistance', () => {
  it('shows whole metres under 1 km and truncated km after', () => {
    expect(formatDistance(0)).toEqual({ value: '0', unit: 'm' });
    expect(formatDistance(999.9)).toEqual({ value: '999', unit: 'm' });
    expect(formatDistance(1000)).toEqual({ value: '1.00', unit: 'km' });
    expect(formatDistance(12_349)).toEqual({ value: '12.34', unit: 'km' });
    expect(formatDistance(123_456)).toEqual({ value: '123.45', unit: 'km' });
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

describe('formatArea', () => {
  it('uses m² under a hectare', () => {
    expect(formatArea(0)).toBe('0 m²');
    expect(formatArea(9_999.9)).toBe('9999 m²');
  });

  it('uses hectares, then km², floored', () => {
    expect(formatArea(10_000)).toBe('1.00 ha');
    expect(formatArea(12_599)).toBe('1.25 ha');
    expect(formatArea(1_000_000)).toBe('1.00 km²');
    expect(formatArea(3_409_999)).toBe('3.40 km²');
  });

  it('never shows a negative area', () => {
    expect(formatArea(-5)).toBe('0 m²');
  });
});
