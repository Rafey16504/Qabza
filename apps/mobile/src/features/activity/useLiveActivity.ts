import { useEffect, useRef } from 'react';

import { useStrings, type Strings } from '@/i18n';

import type { RecorderPhase } from './activityContext';
import { updateRecordingNotice } from './engine/recordingNotice';
import { liveActivity } from './liveActivity';
import {
  liveActivityContent,
  liveActivityLabels,
  liveActivityNeedsUpdate,
  recordingNoticeText,
  showsLiveActivity,
  type LiveActivityContent,
} from './liveActivityContent';
import type { LocalActivity } from './types';

interface Sent {
  activityId: string;
  content: LiveActivityContent;
  atMs: number;
}

/** Android: the notification's stats while recording (throttled like the Live Activity); returns what was sent. */
function sendNoticeStats(
  previous: Sent | null,
  input: Parameters<typeof useLiveActivity>[0],
  t: Strings,
): Sent | null {
  const { phase, activity } = input;
  if (phase !== 'active' || activity?.status !== 'recording') return null;
  const nowMs = Date.now();
  const content = liveActivityContent({ ...input, activity }, t);
  if (previous?.activityId === activity.id && !liveActivityNeedsUpdate(previous, content, nowMs)) {
    return previous;
  }
  updateRecordingNotice(recordingNoticeText(content, t));
  return { activityId: activity.id, content, atMs: nowMs };
}

/**
 * Keeps the iOS Live Activity in step with the recorder: started with the activity, updated as it records (the app
 * runs in the background while recording, so this keeps going on the Lock Screen), ended once it's saved or gone. A
 * leftover from a killed app is ended once recovery finds nothing unfinished. On Android the same content, throttled
 * the same way, re-words the recording notification (it exists only while recording: pausing stops the service).
 */
export function useLiveActivity(input: {
  phase: RecorderPhase;
  activity: LocalActivity | null;
  distanceM: number;
  elapsedMs: number;
  claimEstimateM2: number;
}): void {
  const t = useStrings();
  const sentRef = useRef<Sent | null>(null);
  const { phase, activity, distanceM, elapsedMs, claimEstimateM2 } = input;

  useEffect(() => {
    if (!liveActivity) {
      sentRef.current = sendNoticeStats(
        sentRef.current,
        { phase, activity, distanceM, elapsedMs, claimEstimateM2 },
        t,
      );
      return;
    }
    if (phase === 'loading') return;
    if (!activity || !showsLiveActivity(phase, activity)) {
      if (sentRef.current !== null || liveActivity.isRunning()) {
        sentRef.current = null;
        void liveActivity.end();
      }
      return;
    }
    const nowMs = Date.now();
    const content = liveActivityContent({ activity, distanceM, elapsedMs, claimEstimateM2 }, t);
    const previous = sentRef.current;
    if (previous?.activityId !== activity.id) {
      sentRef.current = { activityId: activity.id, content, atMs: nowMs };
      void liveActivity.start(liveActivityLabels(activity.type, t), content);
      return;
    }
    if (liveActivityNeedsUpdate(previous, content, nowMs)) {
      sentRef.current = { activityId: activity.id, content, atMs: nowMs };
      void liveActivity.update(content);
    }
  }, [phase, activity, distanceM, elapsedMs, claimEstimateM2, t]);

  // Sign out unmounts the recorder (and deletes local trails): nothing may stay on the Lock Screen.
  useEffect(
    () => () => {
      void liveActivity?.end();
    },
    [],
  );
}
