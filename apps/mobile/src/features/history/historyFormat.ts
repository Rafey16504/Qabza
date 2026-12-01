import type { Strings, Units } from '@/i18n/strings/en';
import { groupThousands } from '@/lib/formatNumber';

// Display strings for history and profile. Plain (no Intl) so Vitest and Hermes format the same way; dates use the
// device's time zone through the Date getters. Words come from the player's language, digits stay Western.

/** A lifetime total: "850 m", "12.34 km", "1,234.5 km", "12,345 km" (floored, never overstated). */
export function formatTotalDistance(distanceM: number, units: Units): string {
  const m = Number.isFinite(distanceM) ? Math.max(0, distanceM) : 0;
  if (m < 1000) return `${String(Math.floor(m))} ${units.m}`;
  const km = m / 1000;
  if (km < 100) return `${(Math.floor(km * 100) / 100).toFixed(2)} ${units.km}`;
  if (km < 10_000) return `${groupThousands((Math.floor(km * 10) / 10).toFixed(1))} ${units.km}`;
  return `${groupThousands(Math.floor(km))} ${units.km}`;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "Today, 08:05", "Yesterday, 18:30", "Mon 3 Nov, 08:05", or "3 Nov 2025" for another year. 24-hour clock. */
export function formatActivityDate(
  startedAtMs: number,
  nowMs: number,
  dates: Strings['dates'],
): string {
  const at = new Date(startedAtMs);
  const now = new Date(nowMs);
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const month = dates.months[at.getMonth()] ?? '';
  const date = String(at.getDate());
  if (sameDay(at, now)) return dates.today(time);
  if (sameDay(at, yesterday)) return dates.yesterday(time);
  if (at.getFullYear() === now.getFullYear()) {
    return dates.thisYear(dates.days[at.getDay()] ?? '', date, month, time);
  }
  return dates.otherYear(date, month, String(at.getFullYear()));
}
