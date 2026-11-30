import { z } from 'zod';

import { activityTypeSchema, trailPointSchema } from './trailPoint';

/** Six hours at one fix a second. public.upload_activity enforces the same limit. */
export const maxUploadPoints = 21_600;

/** A fix as uploaded: the shared TrailPoint plus its segment (bumped on every resume, so a pause is never bridged). */
export const uploadPointSchema = z.strictObject({
  ...trailPointSchema.shape,
  segment: z.number().int().nonnegative(),
});
export type UploadPoint = z.infer<typeof uploadPointSchema>;

/**
 * A finished activity sent to public.upload_activity. clientId is the phone's local activity id, so retries are
 * idempotent. Mirrors the server's checks: fixes strictly in time order inside the activity's span, segments never
 * go back, and at least one segment has two fixes (a single fix can't form a line). The server checks again.
 */
export const trailUploadSchema = z
  .strictObject({
    clientId: z.uuid(),
    type: activityTypeSchema,
    startedAtMs: z.number().int().nonnegative(),
    endedAtMs: z.number().int().nonnegative(),
    points: z.array(uploadPointSchema).min(2).max(maxUploadPoints),
  })
  .superRefine((upload, ctx) => {
    if (upload.endedAtMs < upload.startedAtMs) {
      ctx.addIssue({ code: 'custom', path: ['endedAtMs'], message: 'Ends before it starts' });
    }
    const counts = new Map<number, number>();
    let previous: UploadPoint | undefined;
    for (const [index, point] of upload.points.entries()) {
      if (point.tsMs < upload.startedAtMs || point.tsMs > upload.endedAtMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['points', index],
          message: 'Fix outside the activity',
        });
      }
      if (previous && (point.tsMs <= previous.tsMs || point.segment < previous.segment)) {
        ctx.addIssue({ code: 'custom', path: ['points', index], message: 'Fix out of order' });
      }
      counts.set(point.segment, (counts.get(point.segment) ?? 0) + 1);
      previous = point;
    }
    if (![...counts.values()].some((count) => count >= 2)) {
      ctx.addIssue({ code: 'custom', path: ['points'], message: 'No segment has two fixes' });
    }
  });
export type TrailUpload = z.infer<typeof trailUploadSchema>;
