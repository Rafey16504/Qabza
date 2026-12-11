import { AppState } from 'react-native';

// Plain modules only: this file loads before the router, in the headless task runtime too.
import { showLoopNotice } from '@/features/notifications/pushClient';
import { currentStrings } from '@/i18n/language';
import { formatArea } from '@/lib/formatArea';

import { getActivityDb } from './activityDb';
import { getPointsAfter, getUnfinishedActivity } from './activityStore';
import {
  createClaimEstimator,
  type ClaimEstimator,
  type ClosedLoop,
  type EstimateZone,
} from './claimEstimate';
import { readRecordOptions } from './recordOptions';
import { recorderConfig } from './recorderConfig';
import { createDistanceMeter } from './stats';

// The live claim estimate of the recording, one per JS runtime, fed from SQLite. The location task (recorder.ts) feeds
// it after storing each batch, so loops close (and are announced) with the screen off; the screen feeds it on its tick
// and reads the number. Only new rows are read each time. The first read in a runtime only catches up: loops it finds
// were closed before this runtime started (the app was killed and restarted) and aren't announced again.

interface Current {
  activityId: string;
  lastId: number;
  estimator: ClaimEstimator;
  meter: ReturnType<typeof createDistanceMeter>;
  distanceM: number;
  catchingUp: boolean;
  /** When the last new fix was read (device clock). */
  lastFreshAtMs: number;
}

// The estimate searches for loops at most this often in fix time; once fixes stop (a pause, the end, a gap) a search
// it held back would never run, so it is flushed. Only a pause or the end closes a loop whose gap is still open.
const quietFlushMs = recorderConfig.estimateLoopCheckEveryS * 1000;

let current: Current | null = null;
let zones: readonly EstimateZone[] = [];
let land: ReadonlySet<string> = new Set();
let queue: Promise<void> = Promise.resolve();
const loopListeners = new Set<(loop: ClosedLoop) => void>();

async function feed(): Promise<void> {
  const db = await getActivityDb();
  const activity = await getUnfinishedActivity(db);
  if (!activity) return;
  if (current?.activityId !== activity.id) {
    current = {
      activityId: activity.id,
      lastId: 0,
      estimator: createClaimEstimator(activity.type),
      meter: createDistanceMeter(activity.type),
      distanceM: 0,
      catchingUp: true,
      lastFreshAtMs: Date.now(),
    };
    current.estimator.setZones(zones);
    current.estimator.setLand(land);
  }
  const fresh = await getPointsAfter(db, activity.id, current.lastId);
  const last = fresh.at(-1);
  if (last) current.lastId = last.id;
  current.distanceM = current.meter.add(fresh);
  const loops = current.estimator.add(fresh);
  const nowMs = Date.now();
  const stopped = activity.status === 'paused';
  if (fresh.length > 0) current.lastFreshAtMs = nowMs;
  else if (stopped || nowMs - current.lastFreshAtMs >= quietFlushMs) {
    loops.push(...current.estimator.flush(stopped));
  }
  const announce = !current.catchingUp;
  current.catchingUp = false;
  if (announce) for (const loop of loops) await announceLoop(loop);
}

/** Reads new fixes into the estimate (calls run one at a time). Never throws. */
export function feedLiveClaim(): Promise<void> {
  queue = queue.then(feed).catch((error: unknown) => {
    console.warn('Live claim estimate failed', error);
  });
  return queue;
}

/** What the recording has so far, as the screen, the notification and the Live Activity show it. */
export interface LiveClaim {
  areaM2: number;
  /** Metres still to cover before anything counts, or null once it does (a 0 before that only looks broken). */
  startsInM: number | null;
  distanceM: number;
}

export const noClaimYet: LiveClaim = {
  areaM2: 0,
  startsInM: recorderConfig.minClaimDistanceM,
  distanceM: 0,
};

/** The estimate for this activity, or nothing yet when it isn't the one being estimated. */
export function liveClaim(activityId: string): LiveClaim {
  if (current?.activityId !== activityId) return noClaimYet;
  const { estimator, distanceM } = current;
  return { areaM2: estimator.areaM2(), startsInM: estimator.startsInM(), distanceM };
}

/** The player's privacy zones (loaded when recording starts); cells in them don't count. */
export function setLiveClaimZones(next: readonly EstimateZone[]): void {
  zones = next;
  current?.estimator.setZones(next);
}

/** The player's own cells around them (fetched while recording); the trail closes loops against them too. */
export function setLiveClaimLand(next: ReadonlySet<string>): void {
  land = next;
  current?.estimator.setLand(next);
}

/** Where the estimated activity's trail last counted a fix, or null. */
export function liveClaimPosition(activityId: string): { lat: number; lng: number } | null {
  return current?.activityId === activityId ? current.estimator.position() : null;
}

/** Sign out: forget the estimate, the zones and the land. */
export function resetLiveClaim(): void {
  current = null;
  zones = [];
  land = new Set();
}

/** The open app shows a closed loop itself (haptic + message). Returns the unsubscribe. */
export function onLoopClosed(listener: (loop: ClosedLoop) => void): () => void {
  loopListeners.add(listener);
  return () => {
    loopListeners.delete(listener);
  };
}

async function announceLoop(loop: ClosedLoop): Promise<void> {
  if (!(await readRecordOptions()).loopAlerts) return;
  if (AppState.currentState === 'active' && loopListeners.size > 0) {
    for (const listener of loopListeners) listener(loop);
    return;
  }
  const t = currentStrings();
  await showLoopNotice({
    title: t.record.loopNoticeTitle,
    body: t.record.loopNoticeBody(formatArea(loop.areaM2, t.units)),
    channelName: t.record.loopNoticeChannel,
  });
}
