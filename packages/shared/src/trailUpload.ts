import { z } from 'zod';

import { activityNameSchema, activityNoteSchema, segmentMotionSchema } from './activityDetails';
import { activityTypeSchema, trailPointSchema } from './trailPoint';

/** Six hours at one fix a second. public.upload_activity enforces the same limit. */
export const maxUploadPoints = 21_600;

/** More steps than six hours at 9 a second can't be real. public.upload_activity enforces the same limit. */
export const maxUploadSteps = 200_000;

/** A fix as uploaded: the shared TrailPoint plus its segment (bumped on every resume, so a pause is never bridged). */
export const uploadPointSchema = z.strictObject({
  ...trailPointSchema.shape,
  segment: z.number().int().nonnegative(),
});
export type UploadPoint = z.infer<typeof uploadPointSchema>;

/** Where an imported workout came from: the source and the app that wrote it (Android package name / iOS bundle id). */
export const importSourceSchema = z.strictObject({
  kind: z.enum(['health_connect', 'healthkit']),
  app: z.string().min(1).max(200),
});
export type ImportSource = z.infer<typeof importSourceSchema>;

/**
 * A finished activity sent to public.upload_activity, with the player's name / note and per-segment motion hints. clientId is the phone's local activity id, so retries are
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
    /** At most one hint per segment present in points. */
    motion: z.array(segmentMotionSchema).optional(),
    name: activityNameSchema.optional(),
    note: activityNoteSchema.optional(),
    /** Set for a workout imported from a watch app; left out for a phone recording. */
    source: importSourceSchema.optional(),
    /** Steps the phone counted over the running stretches (step 48); left out when none, for cycling and imports. */
    steps: z.number().int().positive().max(maxUploadSteps).optional(),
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
    if (upload.source && upload.motion) {
      ctx.addIssue({ code: 'custom', path: ['motion'], message: 'Imports carry no motion hints' });
    }
    if (upload.steps !== undefined && (upload.source || upload.type === 'cycle')) {
      ctx.addIssue({
        code: 'custom',
        path: ['steps'],
        message: 'Only on-foot recordings carry steps',
      });
    }
    const hinted = new Set<number>();
    for (const [index, hint] of (upload.motion ?? []).entries()) {
      if (!counts.has(hint.segment) || hinted.has(hint.segment)) {
        ctx.addIssue({ code: 'custom', path: ['motion', index], message: 'Hint for no segment' });
      }
      hinted.add(hint.segment);
    }
    if (![...counts.values()].some((count) => count >= 2)) {
      ctx.addIssue({ code: 'custom', path: ['points'], message: 'No segment has two fixes' });
    }
  });
export type TrailUpload = z.infer<typeof trailUploadSchema>;
