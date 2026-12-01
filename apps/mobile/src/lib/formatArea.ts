// Area display shared by the activity summary, the territory card and the profile. Plain (no Intl) so Vitest and
// Hermes agree.

import { groupThousands } from './formatNumber';

/** "850 m²" under a hectare, "1.25 ha" under a square kilometre, then "3.40 km²" (floored, so never overstated). */
export function formatArea(areaM2: number): string {
  const m2 = Number.isFinite(areaM2) ? Math.max(0, areaM2) : 0;
  if (m2 < 10_000) return `${groupThousands(Math.floor(m2))} m²`;
  if (m2 < 1_000_000) return `${(Math.floor(m2 / 100) / 100).toFixed(2)} ha`;
  return `${groupThousands((Math.floor(m2 / 10_000) / 100).toFixed(2))} km²`;
}
