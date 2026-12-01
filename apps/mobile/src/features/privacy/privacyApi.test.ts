import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { parseZoneRows, privacyErrorMessage } from './privacyApi';

describe('parseZoneRows', () => {
  it('turns rows into zones with a LatLng centre', () => {
    expect(
      parseZoneRows([{ id: 'z1', label: 'Home', lat: 31.52, lng: 74.35, radius_m: 200 }]),
    ).toEqual([
      { id: 'z1', label: 'Home', center: { latitude: 31.52, longitude: 74.35 }, radiusM: 200 },
    ]);
  });

  it('drops malformed rows and non-arrays', () => {
    expect(parseZoneRows([{ id: 'z1', lat: 'north', lng: 74, radius_m: 200 }])).toEqual([]);
    expect(parseZoneRows(null)).toEqual([]);
  });
});

describe('privacyErrorMessage', () => {
  it('explains the zone limit', () => {
    expect(privacyErrorMessage({ code: '23514', message: 'at most 5 privacy zones' }, en)).toMatch(
      /most privacy zones/,
    );
  });

  it('never shows server text for unknown errors', () => {
    expect(privacyErrorMessage({ code: 'XX000', message: 'internal detail' }, en)).not.toMatch(
      /internal/,
    );
    expect(privacyErrorMessage(new Error('network'), en)).toMatch(/connection/);
  });

  it('answers in Urdu from the same codes', () => {
    expect(privacyErrorMessage({ code: '23514' }, ur)).toBe(ur.privacy.errors.tooMany);
  });
});
