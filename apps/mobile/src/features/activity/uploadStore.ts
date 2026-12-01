import { activityTypeSchema, type ActivityType } from '@qabza/shared';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { StoredPoint } from './types';

// The upload queue's side of the local database (migration 2 in activityDb.ts). Single statements only: exclusive
// transactions open a second connection and can lock out the recorder's writes.

export interface QueuedUpload {
  id: string;
  type: ActivityType;
  startedAtMs: number;
  endedAtMs: number;
  attempts: number;
}

interface QueuedRow {
  id: string;
  type: string;
  started_at_ms: number;
  ended_at_ms: number;
  upload_attempts: number;
}

/** Finished activities waiting to upload whose retry time has come, oldest first. */
export async function getDueUploads(db: SQLiteDatabase, nowMs: number): Promise<QueuedUpload[]> {
  const rows = await db.getAllAsync<QueuedRow>(
    `select id, type, started_at_ms, ended_at_ms, upload_attempts from activities
      where upload_state = 'queued' and status = 'finished' and ended_at_ms is not null
        and coalesce(next_upload_at_ms, 0) <= ?
      order by ended_at_ms`,
    nowMs,
  );
  return rows.map((row) => ({
    id: row.id,
    type: activityTypeSchema.parse(row.type),
    startedAtMs: row.started_at_ms,
    endedAtMs: row.ended_at_ms,
    attempts: row.upload_attempts,
  }));
}

/** When the next queued upload is due (null when nothing waits). */
export async function getNextUploadAtMs(db: SQLiteDatabase): Promise<number | null> {
  const row = await db.getFirstAsync<{ next_ms: number | null }>(
    `select min(coalesce(next_upload_at_ms, 0)) as next_ms from activities
      where upload_state = 'queued' and status = 'finished'`,
  );
  return row?.next_ms ?? null;
}

/** The fixes to upload, in recorded order. The runtime id (launch-recovery bookkeeping) stays on the phone. */
export async function getUploadPoints(
  db: SQLiteDatabase,
  activityId: string,
): Promise<StoredPoint[]> {
  const rows = await db.getAllAsync<{
    id: number;
    segment: number;
    ts_ms: number;
    lat: number;
    lng: number;
    accuracy_m: number | null;
    speed_mps: number | null;
    mocked: number;
  }>(
    `select id, segment, ts_ms, lat, lng, accuracy_m, speed_mps, mocked
       from points where activity_id = ? order by id`,
    activityId,
  );
  return rows.map((row) => ({
    id: row.id,
    segment: row.segment,
    tsMs: row.ts_ms,
    lat: row.lat,
    lng: row.lng,
    accuracyM: row.accuracy_m,
    speedMps: row.speed_mps,
    mocked: row.mocked === 1,
  }));
}

/** The server has the trail: keep the row (no coordinates) and delete the local fixes. */
export async function markUploaded(
  db: SQLiteDatabase,
  id: string,
  serverId: string,
): Promise<void> {
  await db.runAsync(
    `update activities set upload_state = 'uploaded', server_id = ?, next_upload_at_ms = null where id = ?`,
    serverId,
    id,
  );
  await purgeUploadedPoints(db);
}

/** Deletes fixes of uploaded activities (also catches a crash between markUploaded's two statements). */
export async function purgeUploadedPoints(db: SQLiteDatabase): Promise<void> {
  await db.runAsync(
    `delete from points where activity_id in (select id from activities where upload_state = 'uploaded')`,
  );
}

/** A failed attempt: count it and wait until nextAtMs before the next one. */
export async function scheduleUploadRetry(
  db: SQLiteDatabase,
  id: string,
  nextAtMs: number,
): Promise<void> {
  await db.runAsync(
    `update activities set upload_attempts = upload_attempts + 1, next_upload_at_ms = ? where id = ?`,
    nextAtMs,
    id,
  );
}

/** Makes every queued upload due now (back online, app foregrounded, or the player tapped retry). */
export async function makeUploadsDue(db: SQLiteDatabase): Promise<void> {
  await db.runAsync(
    `update activities set next_upload_at_ms = null where upload_state = 'queued' and next_upload_at_ms is not null`,
  );
}

/** The server refused the trail for good; it stays on the phone (sign out wipes it) and isn't retried. */
export async function markRejected(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(
    `update activities set upload_state = 'rejected', next_upload_at_ms = null where id = ?`,
    id,
  );
}

/** Removes an activity and its fixes (one with nothing to claim). */
export async function deleteActivity(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('delete from activities where id = ?', id);
}
