// The "When" filter on the Activities list: a few fixed periods, turned into a start-time range on the phone's clock
// (local days, so "last 7 days" means today and the six days before it, whatever the time now).

export const activityPeriods = ['any', 'week', 'month', 'year'] as const;
export type ActivityPeriod = (typeof activityPeriods)[number];

const daysBack: Record<'week' | 'month', number> = { week: 6, month: 29 };

/** The start-time range for a period (null ends = open); `any` is no range. */
export function periodRange(
  period: ActivityPeriod,
  nowMs: number,
): { startedFromMs: number | null; startedBeforeMs: number | null } {
  if (period === 'any') return { startedFromMs: null, startedBeforeMs: null };
  const now = new Date(nowMs);
  const from =
    period === 'year'
      ? new Date(now.getFullYear(), 0, 1)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBack[period]);
  return { startedFromMs: from.getTime(), startedBeforeMs: null };
}
