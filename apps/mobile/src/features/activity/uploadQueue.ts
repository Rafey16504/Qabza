import { AppState } from 'react-native';

import { currentAppBuild } from '@/features/app-update/appBuild';
import { onReconnect } from '@/lib/network';
import { supabase } from '@/lib/supabase';

import { getActivityDb } from './activityDb';
import { uploadTrail } from './activityApi';
import { buildTrailUpload } from './uploadPayload';
import { isPermanentUploadError, retryDelayMs } from './uploadPolicy';
import {
  deleteActivity,
  deleteRejectedActivity,
  getDueUploads,
  getNextUploadAtMs,
  getUploadPoints,
  getWaitingUploads,
  makeUploadsDue,
  markRejected,
  markUploaded,
  purgeUploadedPoints,
  scheduleUploadRetry,
  type QueuedUpload,
  type WaitingUpload,
} from './uploadStore';

// Uploads finished activities from SQLite, oldest first, one at a time. Runs only while the signed-in tabs are
// mounted (startUploadQueue). A failed attempt waits with backoff; foregrounding the app or reconnecting retries at once. The queue
// lives in SQLite, so nothing is lost if the app closes mid-upload: re-uploading the same client id is a no-op.

export type UploadStatus =
  /** Waiting its turn (or not looked at yet this launch). */
  | 'queued'
  | 'uploading'
  /** The last attempt failed (offline, server unreachable): retrying with backoff. */
  | 'waiting'
  | 'uploaded'
  /** The server refused this trail; it won't be retried. */
  | 'rejected'
  /** Nothing claimable was recorded, so it was dropped instead of uploaded. */
  | 'empty';

const statuses = new Map<string, UploadStatus>();
// Local activity id -> the server's activity id, for uploads finished this launch (the summary watches its capture).
const serverIds = new Map<string, string>();
const listeners = new Set<() => void>();
let active = false;
// Bumped on stop, so a drain still running after sign out doesn't touch the next player's state.
let generation = 0;
let running: Promise<void> | null = null;
let runAgain = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function setStatus(id: string, status: UploadStatus): void {
  statuses.set(id, status);
  for (const listener of listeners) listener();
}

export function subscribeUploads(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getUploadStatus(id: string): UploadStatus | undefined {
  return statuses.get(id);
}

export function getServerActivityId(id: string): string | undefined {
  return serverIds.get(id);
}

/** Starts the queue for the signed-in player; the returned function stops it (sign out unmounts the tabs). */
export function startUploadQueue(): () => void {
  active = true;
  generation += 1;
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void retryUploadsNow();
  });
  const stopReconnect = onReconnect(() => void retryUploadsNow());
  kickUploads();
  return () => {
    active = false;
    generation += 1;
    subscription.remove();
    stopReconnect();
    clearTimer();
    statuses.clear();
    serverIds.clear();
  };
}

/** Skips any backoff wait and tries every queued upload now. */
export async function retryUploadsNow(): Promise<void> {
  try {
    await makeUploadsDue(await getActivityDb());
  } catch (error) {
    console.warn('Upload retry failed to start', error);
  }
  kickUploads();
}

/** Runs the queue now (or right after the current run). */
export function kickUploads(): void {
  if (!active) return;
  if (running) {
    runAgain = true;
    return;
  }
  clearTimer();
  const gen = generation;
  running = drain(gen)
    .catch((error: unknown) => {
      console.warn('Upload queue failed', error);
    })
    .finally(() => {
      running = null;
      if (runAgain) {
        runAgain = false;
        kickUploads();
      } else if (gen === generation) {
        void scheduleNext();
      }
    });
}

function clearTimer(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

async function scheduleNext(): Promise<void> {
  const nextMs = await getNextUploadAtMs(await getActivityDb());
  if (!active || nextMs === null || timer !== null || running) return;
  timer = setTimeout(
    () => {
      timer = null;
      kickUploads();
    },
    Math.max(0, nextMs - Date.now()),
  );
}

async function drain(gen: number): Promise<void> {
  const db = await getActivityDb();
  await purgeUploadedPoints(db);
  for (const item of await getDueUploads(db, Date.now())) {
    if (gen !== generation) return;
    await uploadOne(item, gen);
  }
}

async function uploadOne(item: QueuedUpload, gen: number): Promise<void> {
  const db = await getActivityDb();
  const payload = buildTrailUpload(item, await getUploadPoints(db, item.id));
  if (payload.kind === 'empty') {
    await deleteActivity(db, item.id);
    setStatus(item.id, 'empty');
    return;
  }
  if (payload.kind === 'invalid') {
    await markRejected(db, item.id);
    setStatus(item.id, 'rejected');
    return;
  }
  setStatus(item.id, 'uploading');
  try {
    const uploaded = await uploadTrail(supabase, payload.upload, currentAppBuild());
    if (gen !== generation) return;
    await markUploaded(db, item.id, uploaded.id);
    serverIds.set(item.id, uploaded.id);
    setStatus(item.id, 'uploaded');
  } catch (error) {
    if (gen !== generation) return;
    // Log the code only: error details must never carry trail data into logs.
    const code =
      typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    if (isPermanentUploadError(error)) {
      console.warn('Activity upload rejected', code);
      await markRejected(db, item.id);
      setStatus(item.id, 'rejected');
      return;
    }
    console.warn('Activity upload failed, will retry', code);
    await scheduleUploadRetry(db, item.id, Date.now() + retryDelayMs(item.attempts + 1));
    setStatus(item.id, 'waiting');
  }
}

/** The phone's activities still waiting to upload or refused by the server (for the inbox). */
export async function listWaitingUploads(): Promise<WaitingUpload[]> {
  return getWaitingUploads(await getActivityDb());
}

/** Removes a trail the server refused for good (it would never count) from the phone. */
export async function discardRejectedUpload(id: string): Promise<void> {
  await deleteRejectedActivity(await getActivityDb(), id);
  statuses.delete(id);
  for (const listener of listeners) listener();
}
