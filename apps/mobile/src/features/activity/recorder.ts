import type { ActivityType } from '@qabza/shared';
import { randomUUID } from 'expo-crypto';

import { ensureLocationServices } from '@/features/map/locationServices';
import { dismissLoopNotice } from '@/features/notifications/pushClient';
import { feedRouteVoice, resetRouteVoice } from '@/features/routes/voice/routeVoice';
import { logCode } from '@/lib/logCode';

import { getActivityDb } from './activityDb';
import {
  appendPoints,
  clearLocalActivities,
  createActivity,
  deleteActivity,
  finishActivity,
  getActivity,
  deletePointsAfter,
  getRuntimeHandover,
  getUnfinishedActivity,
  pauseActivity,
  resumeActivity,
  setActivityDetails,
} from './activityStore';
import { createExpoLocationEngine } from './engine/expoLocationEngine';
import { interruptedAt } from './gapDetector';
import { feedLiveClaim, resetLiveClaim } from './liveClaim';
import { feedLiveReadout } from './liveReadout';
import { clearMotion, startMotion, stopMotion, takeMotionSpans } from './motionSensor';
import { readSteps, stepOutcome } from './stepCount';
import { isTooShort } from './tooShort';
import type { LocalActivity } from './types';
import { getUploadPoints } from './uploadStore';

// Imported first by index.ts so the background task is defined before anything else runs. Every fix is written
// to SQLite here, before the screen or anything else sees it.
// Tags every fix with the JS runtime that stored it. expo-task-manager restarts a killed engine at the next launch
// in its own headless runtime, so a long silence between two runtimes' fixes is how recovery spots a killed app.
const runtimeId = randomUUID();
// The motion sampler and step counter don't survive a killed app: the first stored fix of a runtime restarts them.
let motionResumed = false;

export const recorderEngine = createExpoLocationEngine(async (points) => {
  const stored = await appendPoints(await getActivityDb(), points, runtimeId);
  // The estimate (and its loop alerts), the notification's numbers and the voice directions follow the stored fixes,
  // with the screen off too.
  if (stored > 0) {
    void feedLiveClaim().then(feedLiveReadout);
    void feedRouteVoice();
  }
  if (stored > 0 && !motionResumed) {
    motionResumed = true;
    void startMotion();
  }
  // Fixes with nothing recording mean the engine outlived its activity (crash between steps): stop it.
  if (stored === 0 && points.length > 0) {
    const db = await getActivityDb();
    if ((await getUnfinishedActivity(db))?.status !== 'recording') await recorderEngine.stop();
  }
});

// Lifecycle: the database row changes first, then the engine, so a crash in between leaves a state that the
// next launch can recover (an unfinished activity with the engine stopped is offered resume or finish).

/** expo-location skips asking for fixes while the phone's Location is off and never asks again, so it must be on. */
async function requireLocationServices(): Promise<void> {
  if (!(await ensureLocationServices())) throw new Error('Location is turned off');
}

export async function startActivity(type: ActivityType): Promise<LocalActivity> {
  await requireLocationServices();
  const db = await getActivityDb();
  const id = randomUUID();
  await createActivity(db, { id, type, nowMs: Date.now() });
  try {
    await recorderEngine.start({ activityType: type });
  } catch (error) {
    await finishActivity(db, id, Date.now());
    throw error;
  }
  // A "loop closed" notice still in the shade is about the last recording.
  void dismissLoopNotice().catch((caught: unknown) => {
    logCode('Dismissing the loop notice failed', caught);
  });
  void startMotion();
  return mustGet(id);
}

export async function pauseRecording(activity: LocalActivity): Promise<LocalActivity> {
  await pauseActivity(await getActivityDb(), activity.id, Date.now());
  await recorderEngine.stop();
  void stopMotion();
  return mustGet(activity.id);
}

export async function resumeRecording(activity: LocalActivity): Promise<LocalActivity> {
  await requireLocationServices();
  const db = await getActivityDb();
  await resumeActivity(db, activity.id, Date.now());
  try {
    await recorderEngine.start({ activityType: activity.type });
  } catch (error) {
    await pauseActivity(db, activity.id, Date.now());
    throw error;
  }
  void startMotion();
  return mustGet(activity.id);
}

/** Asks the phone for fixes afresh, for a recording whose old request went quiet. */
export async function restartLocation(): Promise<void> {
  const activity = await getUnfinishedActivity(await getActivityDb());
  if (activity?.status === 'recording') await recorderEngine.start({ activityType: activity.type });
}

/**
 * Saves (finishes) a paused activity with the player's name and note, its step total, and the phone's motion spans
 * plus step cadence spans for the upload's hints (an interrupted one was already paused at its last fix by
 * recoverActivity). Steps are read before the motion samples are cleared. The details are written before
 * the activity turns finished, so the upload queue never sees it without them.
 */
export async function saveRecording(
  activity: LocalActivity,
  details: { name: string; note: string | null },
): Promise<LocalActivity> {
  const db = await getActivityDb();
  await recorderEngine.stop();
  await stopMotion();
  const endMs = Date.now();
  const points = await getUploadPoints(db, activity.id);
  const stepRead = await readSteps(activity.type, points);
  const motionSpans = await takeMotionSpans(activity.startedAtMs, endMs);
  const steps = stepOutcome(points, stepRead, motionSpans);
  const spans = [...motionSpans, ...steps.spans];
  await setActivityDetails(db, activity.id, {
    ...details,
    motionJson: spans.length > 0 ? JSON.stringify(spans) : null,
    steps: steps.total,
  });
  await finishActivity(db, activity.id, endMs);
  return mustGet(activity.id);
}

/** Whether the recording has too little distance to be worth saving (tooShort.ts), from its stored fixes. */
export async function recordingTooShort(activity: LocalActivity): Promise<boolean> {
  return isTooShort(await getUploadPoints(await getActivityDb(), activity.id), activity.type);
}

/** Throws away a recording that was never saved: nothing of it stays on the phone, nothing was uploaded. */
export async function discardRecording(activity: LocalActivity): Promise<void> {
  await deleteActivity(await getActivityDb(), activity.id);
  await recorderEngine.stop();
  await stopMotion();
  await clearMotion();
  resetLiveClaim();
  resetRouteVoice();
}

export type Recovery =
  | { kind: 'none' }
  /** Recording carries on (the engine kept running while the app was closed). */
  | { kind: 'running'; activity: LocalActivity }
  /** Recording stopped while the app was closed: now paused at its last fix; ask to resume or finish. */
  | { kind: 'interrupted'; activity: LocalActivity };

/** Run once at launch: lines the engine up with the database and reports what the player needs to decide. */
export async function recoverActivity(): Promise<Recovery> {
  const db = await getActivityDb();
  const activity = await getUnfinishedActivity(db);
  const running = await recorderEngine.isRunning();
  if (!activity) {
    if (running) await recorderEngine.stop();
    // Nothing is recording: make sure motion sampling isn't left on by a crash.
    await stopMotion();
    return { kind: 'none' };
  }
  if (activity.status === 'paused') {
    if (running) await recorderEngine.stop();
    return { kind: 'interrupted', activity };
  }
  const handover = await getRuntimeHandover(db, activity.id, activity.segment);
  const stoppedAtMs = interruptedAt(
    { runStartedAtMs: activity.runStartedAtMs, ...handover },
    Date.now(),
  );
  if (running && stoppedAtMs === null) {
    recorderEngine.showNotice();
    return { kind: 'running', activity };
  }

  // Interrupted: stop the engine (expo may have restarted it at launch), drop what it wrote before the player chose
  // to resume, and bank time only up to the last fix before the silence.
  await recorderEngine.stop();
  if (stoppedAtMs === null) {
    // Engine not running yet no long silence (killed moments ago): stop at the last fix.
    const untilMs = handover.lastFixMs ?? activity.runStartedAtMs ?? Date.now();
    await pauseActivity(db, activity.id, untilMs);
    return { kind: 'interrupted', activity: await mustGet(activity.id) };
  }
  await deletePointsAfter(db, activity.id, stoppedAtMs);
  await pauseActivity(db, activity.id, stoppedAtMs);
  return { kind: 'interrupted', activity: await mustGet(activity.id) };
}

/** Whether an activity is recording or paused on this phone (signing out would discard it). */
export async function hasUnfinishedActivity(): Promise<boolean> {
  return (await getUnfinishedActivity(await getActivityDb())) !== null;
}

/** Sign out / account deletion: stop recording and delete every local trail. */
export async function discardLocalActivities(): Promise<void> {
  await recorderEngine.stop();
  await stopMotion();
  await clearMotion();
  await clearLocalActivities(await getActivityDb());
  resetLiveClaim();
  resetRouteVoice();
}

async function mustGet(id: string): Promise<LocalActivity> {
  const activity = await getActivity(await getActivityDb(), id);
  if (!activity) throw new Error('Activity disappeared from local storage');
  return activity;
}
