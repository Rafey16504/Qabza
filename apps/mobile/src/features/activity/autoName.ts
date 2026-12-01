import type { ActivityType } from '@qabza/shared';

import type { Strings } from '@/i18n/strings/en';

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/** Local hour → part of day: 5–11 morning, 12–16 afternoon, 17–20 evening, otherwise night. */
export function partOfDay(hour: number): PartOfDay {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

/** The suggested name ("Evening run"), from when the activity started, in the chosen language. */
export function autoName(startedAtMs: number, type: ActivityType, t: Strings): string {
  return t.save.autoName[partOfDay(new Date(startedAtMs).getHours())][type];
}
