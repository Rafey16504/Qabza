import {
  activityTypeSchema,
  trailPointSchema,
  type ActivityType,
  type TrailPoint,
} from '@qabza/shared';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { ActivityStatus, LocalActivity, StoredPoint } from './types';

// Local activity storage. Plain functions that take the database, like the Supabase calls in features/auth/api.ts.

interface ActivityRow {
  id: string;
  type: string;
  status: ActivityStatus;
  started_at_ms: number;
  ended_at_ms: number | null;
  active_ms: number;
  run_started_at_ms: number | null;
  segment: number;
  name: string | null;
  steps: number | null;
}

interface PointRow {
  id: number;
  segment: number;
  ts_ms: number;
  lat: number;
  lng: number;
  accuracy_m: number | null;
  speed_mps: number | null;
  mocked: number;
}

const toActivity = (row: ActivityRow): LocalActivity => ({
  id: row.id,
  type: activityTypeSchema.parse(row.type),
  status: row.status,
  startedAtMs: row.started_at_ms,
  endedAtMs: row.ended_at_ms,
  activeMs: row.active_ms,
  runStartedAtMs: row.run_started_at_ms,
  segment: row.segment,
  name: row.name,
  steps: row.steps,
});

const toPoint = (row: PointRow): StoredPoint => ({
  id: row.id,
  segment: row.segment,
  tsMs: row.ts_ms,
  lat: row.lat,
  lng: row.lng,
  accuracyM: row.accuracy_m,
  speedMps: row.speed_mps,
  mocked: row.mocked === 1,
});

/** The recording or paused activity, if any. */
export async function getUnfinishedActivity(db: SQLiteDatabase): Promise<LocalActivity | null> {
  const row = await db.getFirstAsync<ActivityRow>(
    `select * from activities where status != 'finished' order by started_at_ms desc limit 1`,
  );
  return row ? toActivity(row) : null;
}

export async function getActivity(db: SQLiteDatabase, id: string): Promise<LocalActivity | null> {
  const row = await db.getFirstAsync<ActivityRow>('select * from activities where id = ?', id);
  return row ? toActivity(row) : null;
}

export async function createActivity(
  db: SQLiteDatabase,
  { id, type, nowMs }: { id: string; type: ActivityType; nowMs: number },
): Promise<void> {
  // One statement, so it's atomic without a transaction (exclusive transactions open a second connection, which
  // can lock out the background task's writes).
  const result = await db.runAsync(
    `insert into activities (id, type, status, started_at_ms, run_started_at_ms)
     select ?, ?, 'recording', ?, ?
      where not exists (select 1 from activities where status != 'finished')`,
    id,
    type,
    nowMs,
    nowMs,
  );
  if (result.changes === 0) throw new Error('An activity is already in progress');
}

/** Banks the running stretch (up to untilMs) and stops the clock. */
export async function pauseActivity(
  db: SQLiteDatabase,
  id: string,
  untilMs: number,
): Promise<void> {
  await db.runAsync(
    `update activities
        set status = 'paused',
            active_ms = active_ms + max(0, ? - coalesce(run_started_at_ms, ?)),
            run_started_at_ms = null
      where id = ? and status = 'recording'`,
    untilMs,
    untilMs,
    id,
  );
}

/** Restarts the clock in a new trail segment. */
export async function resumeActivity(db: SQLiteDatabase, id: string, nowMs: number): Promise<void> {
  await db.runAsync(
    `update activities
        set status = 'recording', run_started_at_ms = ?, segment = segment + 1
      where id = ? and status = 'paused'`,
    nowMs,
    id,
  );
}

/** What the player wrote on the save screen and the phone's motion spans (JSON), stored before finishing. */
export async function setActivityDetails(
  db: SQLiteDatabase,
  id: string,
  details: { name: string; note: string | null; motionJson: string | null; steps: number | null },
): Promise<void> {
  await db.runAsync(
    'update activities set name = ?, note = ?, motion_json = ?, steps = ? where id = ?',
    details.name,
    details.note,
    details.motionJson,
    details.steps,
    id,
  );
}

/** Ends the activity and queues it for upload. untilMs is when recording really stopped (the last fix, if the app
 * was killed). */
export async function finishActivity(
  db: SQLiteDatabase,
  id: string,
  untilMs: number,
): Promise<void> {
  await pauseActivity(db, id, untilMs);
  await db.runAsync(
    `update activities set status = 'finished', ended_at_ms = ?, upload_state = 'queued'
      where id = ? and status = 'paused'`,
    untilMs,
    id,
  );
}

const pointColumns = 6;
// SQLite's default limit is 32766 bound variables; batches from the engine are far smaller, this is a safety cap.
const maxPointsPerInsert = 1000;

/**
 * Stores fixes for the recording activity, validated with the shared schema. Fixes that arrive while nothing is
 * recording (a late batch after pause or stop) are dropped, and so are fixes no newer than the newest stored one
 * (a restarted engine first replays its cached last fix). Each chunk is one atomic statement that reads the
 * recording activity and inserts, so no transaction (or second connection) is needed. Returns how many were stored.
 */
export async function appendPoints(
  db: SQLiteDatabase,
  points: readonly TrailPoint[],
  runtimeId: string,
): Promise<number> {
  const valid = points.filter((p) => trailPointSchema.safeParse(p).success);
  let stored = 0;
  for (let i = 0; i < valid.length; i += maxPointsPerInsert) {
    const chunk = valid.slice(i, i + maxPointsPerInsert);
    const rows = chunk
      .map(() => `(${new Array<string>(pointColumns).fill('?').join(', ')})`)
      .join(', ');
    const result = await db.runAsync(
      `with fix (ts_ms, lat, lng, accuracy_m, speed_mps, mocked) as (values ${rows})
       insert into points (activity_id, segment, ts_ms, lat, lng, accuracy_m, speed_mps, mocked, runtime_id)
       select a.id, a.segment, fix.ts_ms, fix.lat, fix.lng, fix.accuracy_m, fix.speed_mps, fix.mocked, ?
         from fix cross join (select id, segment from activities where status = 'recording' limit 1) as a
        where fix.ts_ms > coalesce((select max(ts_ms) from points where activity_id = a.id), 0)`,
      [
        ...chunk.flatMap((p) => [p.tsMs, p.lat, p.lng, p.accuracyM, p.speedMps, p.mocked ? 1 : 0]),
        runtimeId,
      ],
    );
    stored += result.changes;
  }
  return stored;
}

/** Points after a row id, in order: the live screen reads only what's new each tick. */
export async function getPointsAfter(
  db: SQLiteDatabase,
  activityId: string,
  afterId: number,
): Promise<StoredPoint[]> {
  const rows = await db.getAllAsync<PointRow>(
    `select id, segment, ts_ms, lat, lng, accuracy_m, speed_mps, mocked
       from points where activity_id = ? and id > ? order by id`,
    activityId,
    afterId,
  );
  return rows.map(toPoint);
}

/**
 * Timing of the current segment's fixes around the newest JS runtime that stored any: when that runtime's first and
 * last fixes came, and the newest fix an earlier runtime stored before it. All null when the segment has no fix.
 */
export async function getRuntimeHandover(
  db: SQLiteDatabase,
  activityId: string,
  segment: number,
): Promise<{
  lastFixBeforeMs: number | null;
  resumedAtMs: number | null;
  lastFixMs: number | null;
}> {
  const row = await db.getFirstAsync<{
    resumed_at_ms: number | null;
    last_fix_ms: number | null;
    last_fix_before_ms: number | null;
  }>(
    `with seg as (select ts_ms, runtime_id, id from points where activity_id = ? and segment = ?),
          latest as (select runtime_id from seg order by id desc limit 1),
          mine as (select min(ts_ms) as resumed_at_ms, max(ts_ms) as last_fix_ms
                     from seg where runtime_id = (select runtime_id from latest))
     select mine.resumed_at_ms, mine.last_fix_ms,
            (select max(ts_ms) from seg
              where runtime_id != (select runtime_id from latest) and ts_ms <= mine.resumed_at_ms) as last_fix_before_ms
       from mine`,
    activityId,
    segment,
  );
  return {
    lastFixBeforeMs: row?.last_fix_before_ms ?? null,
    resumedAtMs: row?.resumed_at_ms ?? null,
    lastFixMs: row?.last_fix_ms ?? null,
  };
}

/** Drops fixes newer than tsMs (written by an engine restarted at launch before the player chose to resume). */
export async function deletePointsAfter(
  db: SQLiteDatabase,
  activityId: string,
  tsMs: number,
): Promise<void> {
  await db.runAsync('delete from points where activity_id = ? and ts_ms > ?', activityId, tsMs);
}

/** Deletes one activity and its trail: a recording thrown away before it was saved. */
export async function deleteActivity(db: SQLiteDatabase, id: string): Promise<void> {
  // Its points go with it (on delete cascade).
  await db.runAsync('delete from activities where id = ?', id);
}

/** Deletes every local activity and trail, and the watch-import log (sign out / account deletion). */
export async function clearLocalActivities(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('delete from points; delete from activities; delete from workout_imports;');
}
