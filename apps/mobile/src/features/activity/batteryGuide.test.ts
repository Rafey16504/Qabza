import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { batteryGuides, batteryVendorFor, guidesFor } from './batteryGuide';

describe('batteryVendorFor', () => {
  it.each([
    ['Xiaomi', 'xiaomi'],
    ['POCO', 'xiaomi'],
    ['INFINIX MOBILITY LIMITED', 'transsion'],
    ['TECNO', 'transsion'],
    ['OPPO', 'oppo'],
    ['realme', 'oppo'],
    ['vivo', 'vivo'],
    ['samsung', 'other'],
  ] as const)('%s → %s', (maker, vendor) => {
    expect(batteryVendorFor(maker)).toBe(vendor);
  });

  it('falls back to the brand, then to general steps', () => {
    expect(batteryVendorFor(undefined, 'Redmi')).toBe('xiaomi');
    expect(batteryVendorFor(undefined, undefined)).toBe('other');
  });
});

describe('guidesFor', () => {
  it("puts the player's phone first and keeps every guide", () => {
    const guides = guidesFor('vivo');
    expect(guides[0]?.vendor).toBe('vivo');
    expect(guides).toHaveLength(batteryGuides.length);
  });

  it('links every guide to dontkillmyapp over https', () => {
    for (const guide of batteryGuides) expect(guide.url).toMatch(/^https:\/\/dontkillmyapp\.com\//);
  });
});

describe('battery steps', () => {
  it('has steps for every guide in both languages', () => {
    for (const guide of batteryGuides) {
      expect(en.battery.steps[guide.vendor].length).toBeGreaterThan(0);
      expect(ur.battery.steps[guide.vendor]).toHaveLength(en.battery.steps[guide.vendor].length);
    }
  });
});
