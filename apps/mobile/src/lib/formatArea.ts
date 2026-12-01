// Area display shared by the activity summary, the territory card and the profile. Plain (no Intl) so Vitest and
// Hermes agree.

import type { Units } from '@/i18n/strings/en';

import { groupThousands } from './formatNumber';

/** The number and unit apart, for layouts that size them differently (the summary's claimed area). */
export function formatAreaParts(areaM2: number, units: Units): { value: string; unit: string } {
  const m2 = Number.isFinite(areaM2) ? Math.max(0, areaM2) : 0;
  if (m2 < 10_000) return { value: groupThousands(Math.floor(m2)), unit: units.m2 };
  if (m2 < 1_000_000) return { value: (Math.floor(m2 / 100) / 100).toFixed(2), unit: units.ha };
  return { value: groupThousands((Math.floor(m2 / 10_000) / 100).toFixed(2)), unit: units.km2 };
}

/** "850 m²" under a hectare, "1.25 ha" under a square kilometre, then "3.40 km²" (floored, so never overstated). */
export function formatArea(areaM2: number, units: Units): string {
  const { value, unit } = formatAreaParts(areaM2, units);
  return `${value} ${unit}`;
}
