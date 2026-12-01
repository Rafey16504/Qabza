import { z } from 'zod';

/** Limits public.activities enforces on the player's name and note. */
export const activityNameMaxLength = 80;
export const activityNoteMaxLength = 500;

/** The name the player saves an activity under (the app suggests one, e.g. "Evening run"). */
export const activityNameSchema = z.string().trim().min(1).max(activityNameMaxLength);

/** An optional private note; blank means none. */
export const activityNoteSchema = z.string().trim().max(activityNoteMaxLength);

/**
 * What the phone's motion sensor (Android Activity Recognition, iOS Motion & Fitness) said a stretch was. The server
 * drops a `vehicle` segment and flags the activity; `foot` and `cycling` are hints only.
 */
export const motionKindSchema = z.enum(['foot', 'cycling', 'vehicle']);
export type MotionKind = z.infer<typeof motionKindSchema>;

/** One uploaded segment's motion hint. Segments without a hint are simply left out. */
export const segmentMotionSchema = z.strictObject({
  segment: z.number().int().nonnegative(),
  kind: motionKindSchema,
});
export type SegmentMotion = z.infer<typeof segmentMotionSchema>;
