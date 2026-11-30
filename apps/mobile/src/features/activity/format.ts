// Display strings for the live screen. Kept plain (no Intl) so Vitest and Hermes format the same way.

/** "0 m" under 1 km, then "1.23 km". Kilometres keep two decimals so the number visibly moves while walking. */
export function formatDistance(distanceM: number): { value: string; unit: string } {
  if (distanceM < 1000) return { value: String(Math.floor(distanceM)), unit: 'm' };
  return { value: (Math.floor(distanceM / 10) / 100).toFixed(2), unit: 'km' };
}

/** "4:05" under an hour, "1:02:09" after. */
export function formatDuration(elapsedMs: number): string {
  const totalS = Math.max(0, Math.floor(elapsedMs / 1000));
  const h = Math.floor(totalS / 3600);
  const m = Math.floor((totalS % 3600) / 60);
  const s = totalS % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${String(h)}:${String(m).padStart(2, '0')}:${ss}` : `${String(m)}:${ss}`;
}

/** "5:30" (per km); "--:--" when unknown or slower than 99 min/km, which only happens when barely moving. */
export function formatPace(paceSPerKm: number | null): string {
  if (paceSPerKm === null || !Number.isFinite(paceSPerKm) || paceSPerKm >= 100 * 60) return '--:--';
  const rounded = Math.round(paceSPerKm);
  return `${String(Math.floor(rounded / 60))}:${String(rounded % 60).padStart(2, '0')}`;
}

/** "18.4" km/h, or "--" when unknown. */
export function formatSpeed(kmh: number | null): string {
  return kmh === null || !Number.isFinite(kmh) ? '--' : kmh.toFixed(1);
}

/** "850 m²" under a hectare, "1.25 ha" under a square kilometre, then "3.40 km²" (floored, so never overstated). */
export function formatArea(areaM2: number): string {
  const m2 = Math.max(0, areaM2);
  if (m2 < 10_000) return `${String(Math.floor(m2))} m²`;
  if (m2 < 1_000_000) return `${(Math.floor(m2 / 100) / 100).toFixed(2)} ha`;
  return `${(Math.floor(m2 / 10_000) / 100).toFixed(2)} km²`;
}
