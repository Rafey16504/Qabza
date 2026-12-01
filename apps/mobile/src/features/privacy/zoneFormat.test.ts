import { describe, expect, it } from 'vitest';

import { formatZoneRadius, zoneName } from './zoneFormat';

describe('formatZoneRadius', () => {
  it('uses metres below a kilometre and whole kilometres above', () => {
    expect(formatZoneRadius(100)).toBe('100 m');
    expect(formatZoneRadius(500)).toBe('500 m');
    expect(formatZoneRadius(1000)).toBe('1 km');
  });
});

describe('zoneName', () => {
  it('prefers the label and numbers unlabelled zones from 1', () => {
    expect(zoneName('Home', 0)).toBe('Home');
    expect(zoneName(null, 1)).toBe('Zone 2');
  });
});
