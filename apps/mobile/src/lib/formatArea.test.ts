import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { formatArea, formatAreaParts } from './formatArea';

describe('formatArea', () => {
  it('uses m² under a hectare', () => {
    expect(formatArea(0, en.units)).toBe('0 m²');
    expect(formatArea(9_999.9, en.units)).toBe('9,999 m²');
  });

  it('uses hectares, then km², floored', () => {
    expect(formatArea(10_000, en.units)).toBe('1.00 ha');
    expect(formatArea(12_599, en.units)).toBe('1.25 ha');
    expect(formatArea(1_000_000, en.units)).toBe('1.00 km²');
    expect(formatArea(3_409_999, en.units)).toBe('3.40 km²');
  });

  it('groups huge areas and survives non-numbers', () => {
    expect(formatArea(12_345_678_901, en.units)).toBe('12,345.67 km²');
    expect(formatArea(Number.NaN, en.units)).toBe('0 m²');
  });

  it('never shows a negative area', () => {
    expect(formatArea(-5, en.units)).toBe('0 m²');
  });
});

describe('formatAreaParts', () => {
  it('splits the number from the unit', () => {
    expect(formatAreaParts(850.7, en.units)).toEqual({ value: '850', unit: 'm²' });
    expect(formatAreaParts(12_599, en.units)).toEqual({ value: '1.25', unit: 'ha' });
    expect(formatAreaParts(12_345_678_901, en.units)).toEqual({ value: '12,345.67', unit: 'km²' });
  });
});

describe('formatArea in Urdu', () => {
  it('keeps Western digits and grouping with Urdu units', () => {
    expect(formatArea(12_599, ur.units)).toBe('1.25 ہیکٹر');
    expect(formatArea(9_999, ur.units)).toBe('9,999 مربع میٹر');
  });
});
