import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

// One connection per JS runtime, shared by the background location task and the screens. Raw trails stay on the
// phone in this file until the server confirms the upload (uploadQueue.ts); they are wiped on sign out
// (clearLocalActivities, which also forgets watch imports). Never edit a shipped migration: append a new one.
const databaseName = 'qabza-activity.db';

const migrations: string[] = [
  `create table activities (
     id text primary key not null,
     type text not null check (type in ('walk', 'run', 'cycle')),
     status text not null check (status in ('recording', 'paused', 'finished')),
     started_at_ms integer not null,
     ended_at_ms integer,
     active_ms integer not null default 0,
     run_started_at_ms integer,
     segment integer not null default 0
   );
   create index activities_status on activities (status);
   create table points (
     id integer primary key autoincrement,
     activity_id text not null references activities (id) on delete cascade,
     segment integer not null,
     ts_ms integer not null,
     lat real not null,
     lng real not null,
     accuracy_m real,
     speed_mps real,
     -- Which JS runtime stored the fix: a silent handover between runtimes is how launch recovery spots a killed app.
     runtime_id text not null
   );
   create index points_activity on points (activity_id, id);`,
  // 2: upload queue. A finished activity is queued; once uploaded its points are deleted and only the row (no
  // coordinates) stays. Activities finished before this migration are queued too.
  `alter table activities add column upload_state text not null default 'none'
     check (upload_state in ('none', 'queued', 'uploaded', 'rejected'));
   alter table activities add column upload_attempts integer not null default 0;
   alter table activities add column next_upload_at_ms integer;
   alter table activities add column server_id text;
   update activities set upload_state = 'queued' where status = 'finished';
   create index activities_upload on activities (upload_state, next_upload_at_ms);`,
  // 3: the OS's mock-location flag per fix (anti-cheat): uploaded so the server can reject mocked fixes.
  `alter table points add column mocked integer not null default 0 check (mocked in (0, 1));`,
  // 4: recording v2. The player's name and note for the activity, and the phone's motion spans (on foot / cycling /
  // vehicle, JSON) turned into per-segment hints at upload. motion_json is cleared once the server has the activity.
  `alter table activities add column name text;
   alter table activities add column note text;
   alter table activities add column motion_json text;`,
  // 5: watch imports (step 26). One row per health-store workout looked at, so each is handled once: pending (sent,
  // not confirmed yet: retried under the same client id), imported, ignored (not a walk, run or ride), skipped (with
  // the reason, in the inbox until dismissed) or waiting for the player to share its route. Times and the app's id
  // only: routes are read from the store, never kept here.
  `create table workout_imports (
     record_id text primary key not null,
     source text not null check (source in ('health_connect')),
     client_id text not null,
     state text not null check (state in ('pending', 'imported', 'skipped', 'waiting_route', 'ignored')),
     reason text,
     app_id text not null,
     type text check (type in ('walk', 'run', 'cycle')),
     started_at_ms integer not null,
     ended_at_ms integer not null,
     dismissed integer not null default 0 check (dismissed in (0, 1))
   );
   create index workout_imports_state on workout_imports (state, dismissed);`,
  // 6: HealthKit (step 29) as a second source. SQLite can't change a check, so the table is copied.
  `create table workout_imports_new (
     record_id text primary key not null,
     source text not null check (source in ('health_connect', 'healthkit')),
     client_id text not null,
     state text not null check (state in ('pending', 'imported', 'skipped', 'waiting_route', 'ignored')),
     reason text,
     app_id text not null,
     type text check (type in ('walk', 'run', 'cycle')),
     started_at_ms integer not null,
     ended_at_ms integer not null,
     dismissed integer not null default 0 check (dismissed in (0, 1))
   );
   insert into workout_imports_new select * from workout_imports;
   drop table workout_imports;
   alter table workout_imports_new rename to workout_imports;
   create index workout_imports_state on workout_imports (state, dismissed);`,
  // 7: the hybrid type (step 47). The check is copied with the table; foreign keys are off around it (see
  // tableCopies), else dropping the old table would cascade-delete every stored fix.
  `create table activities_new (
     id text primary key not null,
     type text not null check (type in ('walk', 'run', 'hybrid', 'cycle')),
     status text not null check (status in ('recording', 'paused', 'finished')),
     started_at_ms integer not null,
     ended_at_ms integer,
     active_ms integer not null default 0,
     run_started_at_ms integer,
     segment integer not null default 0,
     upload_state text not null default 'none'
       check (upload_state in ('none', 'queued', 'uploaded', 'rejected')),
     upload_attempts integer not null default 0,
     next_upload_at_ms integer,
     server_id text,
     name text,
     note text,
     motion_json text
   );
   insert into activities_new (id, type, status, started_at_ms, ended_at_ms, active_ms, run_started_at_ms, segment,
     upload_state, upload_attempts, next_upload_at_ms, server_id, name, note, motion_json)
   select id, type, status, started_at_ms, ended_at_ms, active_ms, run_started_at_ms, segment,
     upload_state, upload_attempts, next_upload_at_ms, server_id, name, note, motion_json
     from activities;
   drop table activities;
   alter table activities_new rename to activities;
   create index activities_status on activities (status);
   create index activities_upload on activities (upload_state, next_upload_at_ms);`,
  // 8: the step total counted at save (step 48); null when the phone counted none or for cycling.
  `alter table activities add column steps integer;`,
];

/** Migrations that copy a table other tables reference: they run with foreign keys off (SQLite only switches them
 * outside a transaction) and fail if a reference is left broken. Indexes into `migrations`. */
const tableCopies: ReadonlySet<number> = new Set([6]);

async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('pragma user_version');
  const from = row?.user_version ?? 0;
  for (let version = from; version < migrations.length; version++) {
    const sql = migrations[version];
    if (sql === undefined) break;
    const copiesTable = tableCopies.has(version);
    if (copiesTable) await db.execAsync('pragma foreign_keys = off');
    try {
      await db.withTransactionAsync(async () => {
        await db.execAsync(sql);
        if (copiesTable) {
          const broken = await db.getAllAsync('pragma foreign_key_check');
          if (broken.length > 0) throw new Error('activity db migration left broken references');
        }
        await db.execAsync(`pragma user_version = ${String(version + 1)}`);
      });
    } finally {
      if (copiesTable) await db.execAsync('pragma foreign_keys = on');
    }
  }
}

let opening: Promise<SQLiteDatabase> | null = null;

export function getActivityDb(): Promise<SQLiteDatabase> {
  opening ??= (async () => {
    const db = await openDatabaseAsync(databaseName);
    // WAL lets the background task write while a screen reads; busy_timeout waits out a lock instead of failing
    // (a failed write loses fixes); foreign keys make the cascade work.
    await db.execAsync(
      'pragma journal_mode = wal; pragma busy_timeout = 5000; pragma foreign_keys = on;',
    );
    await migrate(db);
    return db;
  })().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}
