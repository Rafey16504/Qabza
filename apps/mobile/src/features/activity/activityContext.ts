import type { ActivityType } from '@qabza/shared';
import { createContext, use } from 'react';

import type { LiveClaim } from './liveClaim';
import type { LocalActivity, StoredPoint } from './types';

export type RecorderPhase =
  /** Checking SQLite and the engine after launch. */
  | 'loading'
  | 'idle'
  /** Recording or paused (see activity.status). */
  | 'active'
  /** Left unfinished by a closed or crashed app: resume or finish. */
  | 'interrupted'
  /** Held to finish: paused on the save screen (name, note), until Save or Resume. */
  | 'reviewing'
  /** Just finished: show the summary until dismissed. */
  | 'finished';

export interface ActivityState {
  phase: RecorderPhase;
  activity: LocalActivity | null;
  points: StoredPoint[];
  distanceM: number;
  elapsedMs: number;
  /** Steps over the running stretches (step 48); null when the phone can't count them or for cycling. */
  steps: number | null;
  /** Local estimate of what the trail could claim (corridor + loops), or how far until it starts; the server decides. */
  claim: LiveClaim;
  /** The loop that just closed while the app was open (`id` grows per loop), for the on-screen message; null once it
   * has been shown for loopMessageMs. */
  closedLoop: { id: number; areaM2: number } | null;
  /** Recording but not moving: shows the "Start moving" chip. */
  stationary: boolean;
  gpsLost: boolean;
  /** Recording with the phone's own Location switched off: nothing arrives until it's back on. */
  servicesOff: boolean;
  busy: boolean;
  error: string | null;
  start: (type: ActivityType) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  /** Hold-to-finish: pauses (if needed) and opens the save screen; under the minimum distance it's dropped instead. */
  review: () => Promise<void>;
  save: (details: { name: string; note: string | null }) => Promise<void>;
  /** Throws the unsaved recording away (the save screen asks first). */
  discard: () => Promise<void>;
  dismissSummary: () => void;
}

export const ActivityContext = createContext<ActivityState | null>(null);

export function useActivity(): ActivityState {
  const value = use(ActivityContext);
  if (!value) throw new Error('useActivity must be used inside <ActivityProvider>');
  return value;
}
