// Area display shared by the activity summary and the territory card. Plain (no Intl) so Vitest and Hermes agree.

/** "850 m²" under a hectare, "1.25 ha" under a square kilometre, then "3.40 km²" (floored, so never overstated). */
export function formatArea(areaM2: number): string {
  const m2 = Math.max(0, areaM2);
  if (m2 < 10_000) return `${String(Math.floor(m2))} m²`;
  if (m2 < 1_000_000) return `${(Math.floor(m2 / 100) / 100).toFixed(2)} ha`;
  return `${(Math.floor(m2 / 10_000) / 100).toFixed(2)} km²`;
}
