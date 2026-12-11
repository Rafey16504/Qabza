import { AppState } from 'react-native';

// Plain modules only: the location task loads this before the router.
import type { Strings } from '@/i18n';
import { currentStrings } from '@/i18n/language';

import type { RecorderPhase } from './activityContext';
import { getActivityDb } from './activityDb';
import { getUnfinishedActivity } from './activityStore';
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
import { liveClaim, type LiveClaim } from './liveClaim';
import { activeElapsedMs } from './stats';
import type { LocalActivity } from './types';

// The recording outside the app: Android's recording notification and the iOS Live Activity. Two callers send it, one
// throttle between them: the open recorder on its one-second tick (useLiveActivity.ts), and the location task after it
// stores a fix (recorder.ts), because React and its timers stop with the screen off while fixes keep coming.

interface Sent {
  activityId: string;
  content: LiveActivityContent;
  atMs: number;
}

let sent: Sent | null = null;

export interface LiveReadout {
  phase: RecorderPhase;
  activity: LocalActivity | null;
  elapsedMs: number;
  claim: LiveClaim;
}

/** Sends the readout where it shows, when a number changed and the last update is old enough. */
export function sendLiveReadout(readout: LiveReadout, t: Strings): void {
  const { phase, activity } = readout;
  if (!liveActivity) {
    // Android's notification exists only while recording: pausing stops the service.
    if (phase !== 'active' || activity?.status !== 'recording') {
      sent = null;
      return;
    }
    const content = liveActivityContent({ ...readout, activity }, t);
    if (remember(activity.id, content) !== 'same') {
      updateRecordingNotice(recordingNoticeText(content, t));
    }
    return;
  }
  if (phase === 'loading') return;
  if (!activity || !showsLiveActivity(phase, activity)) {
    if (sent !== null || liveActivity.isRunning()) endLiveReadout();
    return;
  }
  const content = liveActivityContent({ ...readout, activity }, t);
  const change = remember(activity.id, content);
  if (change === 'new') void liveActivity.start(liveActivityLabels(activity.type, t), content);
  else if (change === 'changed') void liveActivity.update(content);
}

function remember(activityId: string, content: LiveActivityContent): 'new' | 'changed' | 'same' {
  const nowMs = Date.now();
  const isNew = sent?.activityId !== activityId;
  if (!isNew && sent !== null && !liveActivityNeedsUpdate(sent, content, nowMs)) return 'same';
  sent = { activityId, content, atMs: nowMs };
  return isNew ? 'new' : 'changed';
}

/** Takes the Live Activity off the Lock Screen (Android's notification goes with its service). */
export function endLiveReadout(): void {
  sent = null;
  void liveActivity?.end();
}

/** The location task stored fixes: with the app not in front, nothing else refreshes the numbers. Never throws. */
export async function feedLiveReadout(): Promise<void> {
  if (AppState.currentState === 'active') return;
  try {
    const activity = await getUnfinishedActivity(await getActivityDb());
    if (activity?.status !== 'recording') return;
    // iOS lets an app start a Live Activity only while it's open.
    if (liveActivity && sent?.activityId !== activity.id) return;
    sendLiveReadout(
      {
        phase: 'active',
        activity,
        elapsedMs: activeElapsedMs(activity, Date.now()),
        claim: liveClaim(activity.id),
      },
      currentStrings(),
    );
  } catch (error) {
    console.warn('Live readout failed', error);
  }
}
