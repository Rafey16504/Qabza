// How long a season or competition still runs, in the largest whole unit (floored, so it never overstates).

export type TimeLeft =
  { unit: 'days' | 'hours' | 'minutes'; value: number } | { unit: 'ended'; value: 0 };

const minuteMs = 60_000;
const hourMs = 60 * minuteMs;
const dayMs = 24 * hourMs;

export function timeLeft(endsAt: Date, now: Date): TimeLeft {
  const ms = endsAt.getTime() - now.getTime();
  if (!Number.isFinite(ms) || ms <= 0) return { unit: 'ended', value: 0 };
  if (ms >= 2 * dayMs) return { unit: 'days', value: Math.floor(ms / dayMs) };
  if (ms >= 2 * hourMs) return { unit: 'hours', value: Math.floor(ms / hourMs) };
  return { unit: 'minutes', value: Math.max(1, Math.floor(ms / minuteMs)) };
}

/**
 * The calendar month a season covers. Seasons start at local midnight on the 1st in Pakistan time; noon of that day
 * is the same month in any time zone within ±12 h, so no time-zone table is needed.
 */
export function seasonMonth(startsAt: Date): { month: number; year: number } {
  const noon = new Date(startsAt.getTime() + 12 * hourMs);
  return { month: noon.getUTCMonth(), year: noon.getUTCFullYear() };
}
