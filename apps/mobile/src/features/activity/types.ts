import type { ActivityType, TrailPoint } from '@qabza/shared';

/** 'recording' and 'paused' are unfinished; at most one activity is unfinished at a time. */
export type ActivityStatus = 'recording' | 'paused' | 'finished';

/** An activity as kept on the phone (expo-sqlite). Upload to the server arrives in step 7. */
export interface LocalActivity {
  id: string;
  type: ActivityType;
  status: ActivityStatus;
  startedAtMs: number;
  endedAtMs: number | null;
  /** Recorded time banked by earlier runs (start → pause). */
  activeMs: number;
  /** Start of the running stretch; null while paused or finished. */
  runStartedAtMs: number | null;
  /** Bumped on every resume, so a pause never joins two stretches of trail. */
  segment: number;
  /** Set when the player saves it (null before, and for activities from older versions). */
  name: string | null;
  /** Steps counted over the running stretches, set at save (step 48); null when none were counted. */
  steps: number | null;
}

/** A stored fix: the shared TrailPoint plus its row id (read cursor) and segment. */
export interface StoredPoint extends TrailPoint {
  id: number;
  segment: number;
}
