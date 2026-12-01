import { describe, expect, it } from 'vitest';

import { privacyZoneInputSchema, privacyZoneLimits, privacyZoneRadiiM } from './privacyZone';

const base = { lat: 31.52, lng: 74.35, radiusM: 200, label: 'Home' };

describe('privacyZoneInputSchema', () => {
  it('trims the label and turns a blank one into null', () => {
    expect(privacyZoneInputSchema.parse({ ...base, label: '  Home ' }).label).toBe('Home');
    expect(privacyZoneInputSchema.parse({ ...base, label: '   ' }).label).toBeNull();
  });

  it('accepts every radius the app offers', () => {
    for (const radiusM of privacyZoneRadiiM) {
      expect(privacyZoneInputSchema.safeParse({ ...base, radiusM }).success).toBe(true);
    }
  });

  it.each([
    ['too small', { radiusM: privacyZoneLimits.minRadiusM - 1 }],
    ['too large', { radiusM: privacyZoneLimits.maxRadiusM + 1 }],
    ['fractional radius', { radiusM: 150.5 }],
    ['latitude off the globe', { lat: 91 }],
    ['longitude off the globe', { lng: -181 }],
    ['long label', { label: 'x'.repeat(privacyZoneLimits.labelMaxLength + 1) }],
  ])('rejects a %s', (_name, change) => {
    expect(privacyZoneInputSchema.safeParse({ ...base, ...change }).success).toBe(false);
  });
});
