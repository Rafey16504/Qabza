// Area display shared by the activity summary, the territory card and the profile. Plain (no Intl) so Vitest and
// Hermes agree.

import { groupThousands } from './formatNumber';

/** The number and unit apart, for layouts that size them differently (the summary's claimed area). */
export function formatAreaParts(areaM2: number): { value: string; unit: 'm²' | 'ha' | 'km²' } {
  const m2 = Number.isFinite(areaM2) ? Math.max(0, areaM2) : 0;
  if (m2 < 10_000) return { value: groupThousands(Math.floor(m2)), unit: 'm²' };
  if (m2 < 1_000_000) return { value: (Math.floor(m2 / 100) / 100).toFixed(2), unit: 'ha' };
  return { value: groupThousands((Math.floor(m2 / 10_000) / 100).toFixed(2)), unit: 'km²' };
}

/** "850 m²" under a hectare, "1.25 ha" under a square kilometre, then "3.40 km²" (floored, so never overstated). */
export function formatArea(areaM2: number): string {
  const { value, unit } = formatAreaParts(areaM2);
  return `${value} ${unit}`;
}
