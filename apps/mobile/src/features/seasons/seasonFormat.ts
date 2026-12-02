import { formatDistance } from '@/features/activity/format';
import type { Strings } from '@/i18n/strings/en';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';

import type { BadgeMeasure, Competition } from './seasonsApi';
import { seasonMonth, timeLeft } from './timeLeft';

// Words for seasons, competitions and badges. Plain helpers: they take the strings, so tests run them in any language.

type SeasonStrings = Strings['seasons'];

export function formatTimeLeft(endsAt: Date, now: Date, s: SeasonStrings): string {
  const left = timeLeft(endsAt, now);
  return left.unit === 'ended'
    ? s.timeLeft.ended
    : s.timeLeft[left.unit](groupThousands(left.value));
}

/** "December 2026": the same order in English and Urdu. */
export function seasonName(startsAt: Date, s: SeasonStrings): string {
  const { month, year } = seasonMonth(startsAt);
  return `${s.monthNames[month] ?? ''} ${String(year)}`;
}

/** The row title: "December 2026 season" or "Lahore weekly". */
export function competitionTitle(
  competition: Competition,
  t: Strings,
  language: 'en' | 'ur',
): string {
  const s = t.seasons;
  if (competition.kind === 'season') return s.seasonRowTitle(seasonName(competition.startsAt, s));
  return s.weeklyTitle(competition.placeName?.[language] ?? '');
}

/** A badge's progress or goal in its own unit: "12.40 km", "1.00 ha", "5", "3". */
export function formatMeasure(measure: BadgeMeasure, value: number, t: Strings): string {
  switch (measure) {
    case 'distance': {
      const { value: number, unit } = formatDistance(value, t.units);
      return `${number} ${unit}`;
    }
    case 'area':
      return formatArea(value, t.units);
    case 'level':
    case 'count':
      return groupThousands(Math.floor(value));
  }
}

/** "12.40 km / 50.00 km". */
export function formatProgress(
  measure: BadgeMeasure,
  progress: number,
  goal: number,
  t: Strings,
): string {
  return `${formatMeasure(measure, progress, t)} / ${formatMeasure(measure, goal, t)}`;
}
