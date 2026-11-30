import type { ActivityType } from '@qabza/shared';
import { createContext, use } from 'react';

import type { LocalActivity, StoredPoint } from './types';

export type RecorderPhase =
  /** Checking SQLite and the engine after launch. */
  | 'loading'
  | 'idle'
  /** Recording or paused (see activity.status). */
  | 'active'
  /** Left unfinished by a closed or crashed app: resume or finish. */
  | 'interrupted'
  /** Just finished: show the summary until dismissed. */
  | 'finished';

export interface ActivityState {
  phase: RecorderPhase;
  activity: LocalActivity | null;
  points: StoredPoint[];
  distanceM: number;
  elapsedMs: number;
  gpsLost: boolean;
  busy: boolean;
  error: string | null;
  start: (type: ActivityType) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  finish: () => Promise<void>;
  dismissSummary: () => void;
}

export const ActivityContext = createContext<ActivityState | null>(null);

export function useActivity(): ActivityState {
  const value = use(ActivityContext);
  if (!value) throw new Error('useActivity must be used inside <ActivityProvider>');
  return value;
}
