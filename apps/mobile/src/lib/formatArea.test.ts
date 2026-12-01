import { describe, expect, it } from 'vitest';

import { formatArea, formatAreaParts } from './formatArea';

describe('formatArea', () => {
  it('uses m² under a hectare', () => {
    expect(formatArea(0)).toBe('0 m²');
    expect(formatArea(9_999.9)).toBe('9,999 m²');
  });

  it('uses hectares, then km², floored', () => {
    expect(formatArea(10_000)).toBe('1.00 ha');
    expect(formatArea(12_599)).toBe('1.25 ha');
    expect(formatArea(1_000_000)).toBe('1.00 km²');
    expect(formatArea(3_409_999)).toBe('3.40 km²');
  });

  it('groups huge areas and survives non-numbers', () => {
    expect(formatArea(12_345_678_901)).toBe('12,345.67 km²');
    expect(formatArea(Number.NaN)).toBe('0 m²');
  });

  it('never shows a negative area', () => {
    expect(formatArea(-5)).toBe('0 m²');
  });
});

describe('formatAreaParts', () => {
  it('splits the number from the unit', () => {
    expect(formatAreaParts(850.7)).toEqual({ value: '850', unit: 'm²' });
    expect(formatAreaParts(12_599)).toEqual({ value: '1.25', unit: 'ha' });
    expect(formatAreaParts(12_345_678_901)).toEqual({ value: '12,345.67', unit: 'km²' });
  });
});
