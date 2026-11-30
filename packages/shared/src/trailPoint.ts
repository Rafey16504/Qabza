import { z } from 'zod';

export const activityTypeSchema = z.enum(['walk', 'run', 'cycle']);
export type ActivityType = z.infer<typeof activityTypeSchema>;

/** One recorded GPS fix. Units sit in the field names so app, SQL and server can't disagree. */
export const trailPointSchema = z.strictObject({
  tsMs: z.number().int().nonnegative(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().nonnegative().nullable(),
  speedMps: z.number().nonnegative().nullable(),
});
export type TrailPoint = z.infer<typeof trailPointSchema>;
