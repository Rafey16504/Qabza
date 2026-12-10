import type { ActivityType } from '@qabza/shared';

import type { Strings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';

import type { RecorderPhase } from './activityContext';
import { formatDistance, formatDuration } from './format';
import { recorderConfig } from './recorderConfig';
import type { LocalActivity } from './types';

// What the iOS Live Activity shows while recording (pure; liveActivity.ts sends it). Only words and numbers the
// player already sees on the recorder: never a place or a coordinate.

export interface LiveActivityLabels {
  symbol: string;
  estimateLabel: string;
  distanceLabel: string;
  timeLabel: string;
}

export interface LiveActivityContent {
  status: string;
  paused: boolean;
  estimate: string;
  estimateSpoken: string;
  distance: string;
  elapsed: string;
  /** While recording: when the moving clock would have started, so the system counts it up. Null while paused. */
  timerStartMs: number | null;
}

const symbols: Record<ActivityType, string> = {
  walk: 'figure.walk',
  run: 'figure.run',
  hybrid: 'figure.mixed.cardio',
  cycle: 'figure.outdoor.cycle',
};

/** Shown while an activity is unfinished: recording, paused, left unfinished or on the save screen. */
export function showsLiveActivity(phase: RecorderPhase, activity: LocalActivity | null): boolean {
  if (activity === null || activity.status === 'finished') return false;
  return phase === 'active' || phase === 'interrupted' || phase === 'reviewing';
}

export function liveActivityLabels(type: ActivityType, t: Strings): LiveActivityLabels {
  return {
    symbol: symbols[type],
    estimateLabel: t.record.claimEstimate,
    distanceLabel: t.record.stats.distance,
    timeLabel: t.record.stats.time,
  };
}

export function liveActivityContent(
  input: {
    activity: LocalActivity;
    distanceM: number;
    elapsedMs: number;
    claimEstimateM2: number;
  },
  t: Strings,
): LiveActivityContent {
  const { activity } = input;
  const recording = activity.status === 'recording' && activity.runStartedAtMs !== null;
  const area = formatArea(input.claimEstimateM2, t.units);
  const distance = formatDistance(input.distanceM, t.units);
  return {
    status: recording ? t.record.recording(t.activityTypes.noun[activity.type]) : t.record.paused,
    paused: !recording,
    estimate: area,
    estimateSpoken: t.record.estimateSpoken(area),
    distance: `${distance.value} ${distance.unit}`,
    elapsed: formatDuration(input.elapsedMs),
    timerStartMs:
      recording && activity.runStartedAtMs !== null
        ? activity.runStartedAtMs - activity.activeMs
        : null,
  };
}

/**
 * Whether a new content should go out: always when recording starts / stops or the timer moves, otherwise only when
 * a shown number changed and the last update is at least liveActivityMinUpdateMs old (iOS budgets updates).
 */
export function liveActivityNeedsUpdate(
  sent: { content: LiveActivityContent; atMs: number },
  next: LiveActivityContent,
  nowMs: number,
): boolean {
  const before = sent.content;
  if (
    before.paused !== next.paused ||
    before.status !== next.status ||
    before.timerStartMs !== next.timerStartMs ||
    (next.paused && before.elapsed !== next.elapsed)
  ) {
    return true;
  }
  const changed = before.distance !== next.distance || before.estimate !== next.estimate;
  return changed && nowMs - sent.atMs >= recorderConfig.liveActivityMinUpdateMs;
}
