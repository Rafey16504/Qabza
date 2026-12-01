import { z } from 'zod';

import type { Strings } from '@/i18n/strings/en';

// Anti-cheat flags the server puts on an activity (public.activity_flag): each one means some fixes earned nothing.
// The player is always told why, in plain words, never just that something was wrong.

export const activityFlags = [
  'mock_location',
  'vehicle_speed',
  'impossible_acceleration',
  'phone_vehicle',
] as const;
export type ActivityFlag = (typeof activityFlags)[number];

const isActivityFlag = (value: string): value is ActivityFlag =>
  (activityFlags as readonly string[]).includes(value);

/** A row's flags. Values this app doesn't know (a newer server) are skipped rather than failing the row. */
export const activityFlagsSchema = z
  .array(z.string())
  .transform((values) => values.filter(isActivityFlag));

/** Why the flagged part of an activity didn't count, as a sentence for the player (`t.flags` has one per flag). */
export function flagReason(flag: ActivityFlag, t: Strings): string {
  return t.flags[flag];
}
