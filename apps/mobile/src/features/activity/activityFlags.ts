import { z } from 'zod';

// Anti-cheat flags the server puts on an activity (public.activity_flag): each one means some fixes earned nothing.
// The player is always told why, in plain words, never just that something was wrong.

export const activityFlags = ['mock_location', 'vehicle_speed', 'impossible_acceleration'] as const;
export type ActivityFlag = (typeof activityFlags)[number];

const isActivityFlag = (value: string): value is ActivityFlag =>
  (activityFlags as readonly string[]).includes(value);

/** A row's flags. Values this app doesn't know (a newer server) are skipped rather than failing the row. */
export const activityFlagsSchema = z
  .array(z.string())
  .transform((values) => values.filter(isActivityFlag));

/** Why the flagged part of an activity didn't count, as a sentence for the player. */
export function flagReason(flag: ActivityFlag): string {
  switch (flag) {
    case 'mock_location':
      return "Locations from a mock-location app don't count, so those parts earned nothing.";
    case 'vehicle_speed':
      return 'Part of this trip was at vehicle speed, so that part earned nothing.';
    case 'impossible_acceleration':
      return 'Part of the trail sped up faster than anyone can (often a GPS glitch), so that part earned nothing.';
  }
}
