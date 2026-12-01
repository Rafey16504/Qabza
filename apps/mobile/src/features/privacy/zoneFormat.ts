import type { Strings, Units } from '@/i18n/strings/en';

/** "200 m", "1 km". */
export function formatZoneRadius(radiusM: number, units: Units): string {
  return radiusM >= 1000 && radiusM % 1000 === 0
    ? `${String(radiusM / 1000)} ${units.km}`
    : `${String(radiusM)} ${units.m}`;
}

/** A zone's name: its label, or "Zone 2" by position when it has none. */
export function zoneName(label: string | null, index: number, t: Strings): string {
  return label ?? t.privacy.zoneName(index + 1);
}
