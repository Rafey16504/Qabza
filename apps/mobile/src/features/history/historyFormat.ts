import type { ActivityType } from '@qabza/shared';

import { groupThousands } from '@/lib/formatNumber';

// Display strings for history and profile. Plain (no Intl) so Vitest and Hermes format the same way; dates use the
// device's time zone through the Date getters.

const typeLabels: Record<ActivityType, string> = { walk: 'Walk', run: 'Run', cycle: 'Ride' };

export function activityTypeLabel(type: ActivityType): string {
  return typeLabels[type];
}

/** A lifetime total: "850 m", "12.34 km", "1,234.5 km", "12,345 km" (floored, never overstated). */
export function formatTotalDistance(distanceM: number): string {
  const m = Number.isFinite(distanceM) ? Math.max(0, distanceM) : 0;
  if (m < 1000) return `${String(Math.floor(m))} m`;
  const km = m / 1000;
  if (km < 100) return `${(Math.floor(km * 100) / 100).toFixed(2)} km`;
  if (km < 10_000) return `${groupThousands((Math.floor(km * 10) / 10).toFixed(1))} km`;
  return `${groupThousands(Math.floor(km))} km`;
}

const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "Today, 08:05", "Yesterday, 18:30", "Mon 3 Nov, 08:05", or "3 Nov 2025" for another year. 24-hour clock. */
export function formatActivityDate(startedAtMs: number, nowMs: number): string {
  const at = new Date(startedAtMs);
  const now = new Date(nowMs);
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const month = months[at.getMonth()] ?? '';
  if (sameDay(at, now)) return `Today, ${time}`;
  if (sameDay(at, yesterday)) return `Yesterday, ${time}`;
  if (at.getFullYear() === now.getFullYear()) {
    return `${days[at.getDay()] ?? ''} ${String(at.getDate())} ${month}, ${time}`;
  }
  return `${String(at.getDate())} ${month} ${String(at.getFullYear())}`;
}
