// Display strings for the live screen. Kept plain (no Intl) so Vitest and Hermes format the same way; digits are
// Western in every language.

import type { Units } from '@/i18n/strings/en';

/** "0 m" under 1 km, then "1.23 km". Kilometres keep two decimals so the number visibly moves while walking. */
export function formatDistance(
  distanceM: number,
  units: Units,
): { value: string; unit: string; spoken: string } {
  if (distanceM < 1000) {
    const value = String(Math.floor(distanceM));
    return { value, unit: units.m, spoken: `${value} ${units.spokenM}` };
  }
  const value = (Math.floor(distanceM / 10) / 100).toFixed(2);
  return { value, unit: units.km, spoken: `${value} ${units.spokenKm}` };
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
