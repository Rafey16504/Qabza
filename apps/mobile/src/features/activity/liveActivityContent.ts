import type { ActivityType } from '@qabza/shared';

import type { Strings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';

import type { RecorderPhase } from './activityContext';
import type { LiveClaim } from './liveClaim';
import { formatDistance, formatDuration, formatPace, formatSpeed } from './format';
import { recorderConfig } from './recorderConfig';
import { paceSPerKm, speedKmh } from './stats';
import type { LocalActivity } from './types';

// What the iOS Live Activity and the Android recording notification show (pure; liveReadout.ts sends it). Only
// words and numbers the player already sees on the recorder: never a place or a coordinate.

export interface LiveActivityLabels {
  symbol: string;
  estimateLabel: string;
  distanceLabel: string;
  timeLabel: string;
  /** "Avg pace", or "Avg speed" for cycling (the recorder's own label). */
  paceLabel: string;
}

export interface LiveActivityContent {
  status: string;
  paused: boolean;
  estimate: string;
  estimateSpoken: string;
  /** False until the trail is long enough to claim anything: the estimate then says how far is left. */
  estimating: boolean;
  distance: string;
  elapsed: string;
  /** "5:30 /km" ("18.4 km/h" cycling); "Paused" while paused; null (hidden) under paceMinDistanceM. */
  pace: string | null;
  /** While recording: when the moving clock would have started, so the system counts it up. Null while paused. */
  timerStartMs: number | null;
}

/** Nothing counts under this much trail. */
const minM = String(recorderConfig.minClaimDistanceM);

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
    paceLabel: type === 'cycle' ? t.record.stats.avgSpeed : t.record.stats.avgPace,
  };
}

export function liveActivityContent(
  input: {
    activity: LocalActivity;
    elapsedMs: number;
    claim: LiveClaim;
  },
  t: Strings,
): LiveActivityContent {
  const { activity, claim } = input;
  const { distanceM } = claim;
  const recording = activity.status === 'recording' && activity.runStartedAtMs !== null;
  const area = formatArea(claim.areaM2, t.units);
  const distance = formatDistance(distanceM, t.units);
  return {
    status: recording ? t.record.recording(t.activityTypes.noun[activity.type]) : t.record.paused,
    paused: !recording,
    estimate:
      claim.startsInM === null ? area : t.record.claimStartsInShort(String(claim.startsInM)),
    estimateSpoken:
      claim.startsInM === null
        ? t.record.estimateSpoken(area)
        : t.record.claimStartsSpoken(minM, String(claim.startsInM)),
    estimating: claim.startsInM === null,
    distance: `${distance.value} ${distance.unit}`,
    elapsed: formatDuration(input.elapsedMs),
    pace: recording ? paceText(activity.type, distanceM, input.elapsedMs, t) : t.record.paused,
    timerStartMs:
      recording && activity.runStartedAtMs !== null
        ? activity.runStartedAtMs - activity.activeMs
        : null,
  };
}

/** The recorder's pace (speed for cycling) with its unit, or null while it's still hidden there. */
function paceText(
  type: ActivityType,
  distanceM: number,
  elapsedMs: number,
  t: Strings,
): string | null {
  if (type === 'cycle') {
    const kmh = speedKmh(distanceM, elapsedMs);
    return kmh === null ? null : `${formatSpeed(kmh)} ${t.units.kmh}`;
  }
  const pace = paceSPerKm(distanceM, elapsedMs);
  return pace === null ? null : `${formatPace(pace)} ${t.units.perKm}`;
}

/** Android's notification text: the clock counts by itself (a chronometer) while recording, so it's left out. */
export function recordingNoticeText(
  content: LiveActivityContent,
  t: Strings,
): { title: string; body: string; chronometerStartMs: number | null } {
  const parts = [
    content.estimating
      ? t.record.notificationEstimate(content.estimate)
      : t.record.claimStartsAfter(minM),
    content.distance,
  ];
  if (content.timerStartMs === null) parts.push(content.elapsed);
  if (content.pace !== null && !content.paused) parts.push(content.pace);
  return {
    title: content.status,
    body: parts.join(t.record.notificationSeparator),
    chronometerStartMs: content.timerStartMs,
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
  const changed =
    before.distance !== next.distance ||
    before.estimate !== next.estimate ||
    before.pace !== next.pace;
  return changed && nowMs - sent.atMs >= recorderConfig.liveActivityMinUpdateMs;
}
