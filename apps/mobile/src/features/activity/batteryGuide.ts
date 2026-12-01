// What a player changes on their phone so the OS doesn't stop an activity with the screen off. Pakistani
// best-sellers first (Xiaomi, Infinix, Tecno, Oppo, Vivo); steps follow dontkillmyapp.com, which keeps them current.

export type BatteryVendor = 'xiaomi' | 'transsion' | 'oppo' | 'vivo' | 'other';

export interface BatteryGuide {
  vendor: BatteryVendor;
  /** Brand names as players know them; null for the catch-all, which takes its name from the strings. */
  brands: string | null;
  /** The dontkillmyapp.com page with screenshots and per-version detail. */
  url: string;
}

const site = 'https://dontkillmyapp.com';

// The steps themselves are in the strings (`battery.steps[vendor]`), in the player's language.
export const batteryGuides: readonly BatteryGuide[] = [
  { vendor: 'xiaomi', brands: 'Xiaomi, Redmi, POCO', url: `${site}/xiaomi` },
  { vendor: 'transsion', brands: 'Infinix, Tecno, itel', url: `${site}/tecno` },
  { vendor: 'oppo', brands: 'Oppo, Realme', url: `${site}/oppo` },
  { vendor: 'vivo', brands: 'Vivo', url: `${site}/vivo` },
  { vendor: 'other', brands: null, url: `${site}/general` },
];

const vendorByMaker: readonly [RegExp, BatteryVendor][] = [
  [/xiaomi|redmi|poco/i, 'xiaomi'],
  [/infinix|tecno|itel|transsion/i, 'transsion'],
  [/oppo|realme|oneplus/i, 'oppo'],
  [/vivo|iqoo/i, 'vivo'],
];

/** The vendor for Android's `Manufacturer` / `Brand` strings; unknown makers get the general steps. */
export function batteryVendorFor(...makers: (string | undefined)[]): BatteryVendor {
  for (const maker of makers) {
    if (!maker) continue;
    const match = vendorByMaker.find(([pattern]) => pattern.test(maker));
    if (match) return match[1];
  }
  return 'other';
}

/** All guides with the player's own phone first. */
export function guidesFor(vendor: BatteryVendor): BatteryGuide[] {
  return [...batteryGuides].sort(
    (a, b) => Number(b.vendor === vendor) - Number(a.vendor === vendor),
  );
}
