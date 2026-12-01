// What a player changes on their phone so the OS doesn't stop an activity with the screen off. Pakistani
// best-sellers first (Xiaomi, Infinix, Tecno, Oppo, Vivo); steps follow dontkillmyapp.com, which keeps them current.

export type BatteryVendor = 'xiaomi' | 'transsion' | 'oppo' | 'vivo' | 'other';

export interface BatteryGuide {
  vendor: BatteryVendor;
  /** Brand names as players know them. */
  name: string;
  steps: readonly string[];
  /** The dontkillmyapp.com page with screenshots and per-version detail. */
  url: string;
}

const site = 'https://dontkillmyapp.com';

export const batteryGuides: readonly BatteryGuide[] = [
  {
    vendor: 'xiaomi',
    name: 'Xiaomi, Redmi, POCO',
    steps: [
      'Settings › Apps › Qabza › turn on Autostart.',
      'Settings › Apps › Qabza › Battery saver › No restrictions.',
      'Open Recents, then long-press Qabza (or drag it down) and tap the padlock to lock it.',
    ],
    url: `${site}/xiaomi`,
  },
  {
    vendor: 'transsion',
    name: 'Infinix, Tecno, itel',
    steps: [
      'Settings › Battery › Battery saving settings: turn off power saving for Qabza.',
      'Phone Master › Toolbox › Auto-start management: allow Qabza.',
      'Open Recents and tap the lock on Qabza.',
    ],
    url: `${site}/tecno`,
  },
  {
    vendor: 'oppo',
    name: 'Oppo, Realme',
    steps: [
      'Settings › Apps › Qabza › turn on Allow auto launch.',
      'Settings › Apps › Qabza › Battery usage: allow background activity.',
      'Open Recents, tap the menu on Qabza and lock it.',
    ],
    url: `${site}/oppo`,
  },
  {
    vendor: 'vivo',
    name: 'Vivo',
    steps: [
      'Settings › Apps › Autostart: turn on Qabza.',
      'Settings › Battery › Background power consumption: allow Qabza.',
      'Open Recents, tap the menu on Qabza and choose Lock.',
    ],
    url: `${site}/vivo`,
  },
  {
    vendor: 'other',
    name: 'Other phones',
    steps: [
      'Settings › Apps › Qabza › Battery: choose Unrestricted (or turn off battery optimisation).',
      'If your phone has an app lock in Recents, lock Qabza there.',
    ],
    url: `${site}/general`,
  },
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
