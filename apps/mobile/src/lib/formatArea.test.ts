import { describe, expect, it } from 'vitest';

import { formatArea } from './formatArea';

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
