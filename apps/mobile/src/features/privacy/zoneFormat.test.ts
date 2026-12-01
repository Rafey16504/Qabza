import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { formatZoneRadius, zoneName } from './zoneFormat';

describe('formatZoneRadius', () => {
  it('uses metres below a kilometre and whole kilometres above', () => {
    expect(formatZoneRadius(100, en.units)).toBe('100 m');
    expect(formatZoneRadius(500, en.units)).toBe('500 m');
    expect(formatZoneRadius(1000, en.units)).toBe('1 km');
  });
});

describe('zoneName', () => {
  it('prefers the label and numbers unlabelled zones from 1', () => {
    expect(zoneName('Home', 0, en)).toBe('Home');
    expect(zoneName(null, 1, en)).toBe('Zone 2');
  });
});

describe('zone text in Urdu', () => {
  it('translates units and the fallback name', () => {
    expect(formatZoneRadius(1000, ur.units)).toBe('1 کلومیٹر');
    expect(zoneName(null, 1, ur)).toBe('زون 2');
  });
});
