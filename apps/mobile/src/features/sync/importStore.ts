import type { ActivityType } from '@qabza/shared';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { SkipReason, TimeRange } from './workoutImport';
import type { SourceId } from './workoutSource';

// The phone's log of workouts it has looked at (activityDb migration 5): no routes, only times and the app's id.

export type ImportState = 'pending' | 'imported' | 'skipped' | 'waiting_route' | 'ignored';

export interface ImportRow {
  recordId: string;
  source: SourceId;
  clientId: string;
  state: ImportState;
  reason: SkipReason | null;
  appId: string;
  type: ActivityType | null;
  startedAtMs: number;
  endedAtMs: number;
}

/** A workout that wasn't added, for the inbox. */
export type SkippedImport = ImportRow & { state: 'skipped'; reason: SkipReason };

interface Row {
  record_id: string;
  source: SourceId;
  client_id: string;
  state: ImportState;
  reason: SkipReason | null;
  app_id: string;
  type: ActivityType | null;
  started_at_ms: number;
  ended_at_ms: number;
}

const toImport = (row: Row): ImportRow => ({
  recordId: row.record_id,
  source: row.source,
  clientId: row.client_id,
  state: row.state,
  reason: row.reason,
  appId: row.app_id,
  type: row.type,
  startedAtMs: row.started_at_ms,
  endedAtMs: row.ended_at_ms,
});

/** Every workout already looked at, by record id. */
export async function knownImports(db: SQLiteDatabase): Promise<Map<string, ImportRow>> {
  const rows = await db.getAllAsync<Row>('select * from workout_imports');
  return new Map(rows.map((row) => [row.record_id, toImport(row)]));
}

/** Records (or updates) what happened to a workout. A skipped one shows in the inbox again until dismissed. */
export async function saveImport(db: SQLiteDatabase, row: ImportRow): Promise<void> {
  await db.runAsync(
    `insert into workout_imports
       (record_id, source, client_id, state, reason, app_id, type, started_at_ms, ended_at_ms)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict (record_id) do update set state = excluded.state, reason = excluded.reason`,
    row.recordId,
    row.source,
    row.clientId,
    row.state,
    row.reason,
    row.appId,
    row.type,
    row.startedAtMs,
    row.endedAtMs,
  );
}

export async function listSkippedImports(db: SQLiteDatabase): Promise<SkippedImport[]> {
  const rows = await db.getAllAsync<Row>(
    `select * from workout_imports
      where state = 'skipped' and reason is not null and dismissed = 0
      order by started_at_ms desc`,
  );
  return rows.map(toImport).filter((row): row is SkippedImport => row.reason !== null);
}

export async function countWaitingRoutes(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    "select count(*) as n from workout_imports where state = 'waiting_route'",
  );
  return row?.n ?? 0;
}

/** Hides skipped workouts from the inbox; the rows stay so they are never looked at again. */
export async function dismissSkippedImports(
  db: SQLiteDatabase,
  recordIds: string[],
): Promise<void> {
  for (const id of recordIds) {
    await db.runAsync('update workout_imports set dismissed = 1 where record_id = ?', id);
  }
}

/** Activities recorded on this phone (any state), so an import never doubles one that hasn't uploaded yet. */
export async function localActivityRanges(db: SQLiteDatabase, nowMs: number): Promise<TimeRange[]> {
  const rows = await db.getAllAsync<{ started_at_ms: number; ended_at_ms: number | null }>(
    'select started_at_ms, ended_at_ms from activities',
  );
  return rows.map((row) => ({ startMs: row.started_at_ms, endMs: row.ended_at_ms ?? nowMs }));
}
