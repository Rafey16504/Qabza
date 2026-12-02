import { z } from 'zod';

import { activityNameMaxLength, activityNameSchema } from './activityDetails';
import { activityTypeSchema } from './trailPoint';

/** Limits public.save_route / private.route_config enforce. */
export const routeNameMaxLength = activityNameMaxLength;
export const routeMaxPoints = 5000;
export const routeMaxLengthM = 50_000;

/** A route's name: the same 1-80 trimmed rule as an activity's. */
export const routeNameSchema = activityNameSchema;

/** One point of a planned line as GeoJSON orders it: [lng, lat]. */
export const routePositionSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
export type RoutePosition = z.infer<typeof routePositionSchema>;

/** A planned line, start first (the server also refuses one longer than routeMaxLengthM). */
export const routePathSchema = z.array(routePositionSchema).min(2).max(routeMaxPoints);

/** What the app sends to public.save_route. Distance, loop and privacy-zone cutting are the server's. */
export const routeInputSchema = z.strictObject({
  name: routeNameSchema,
  activityType: activityTypeSchema,
  snapped: z.boolean(),
  path: routePathSchema,
});
export type RouteInput = z.infer<typeof routeInputSchema>;
