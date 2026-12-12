import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';

import { uploadTrail } from '@/features/activity/activityApi';
import { getActivityDb } from '@/features/activity/activityDb';
import { autoName } from '@/features/activity/autoName';
import { currentAppBuild } from '@/features/app-update/appBuild';
import { currentStrings } from '@/i18n/language';
import { logCode } from '@/lib/logCode';
import { onReconnect } from '@/lib/network';
import { supabase } from '@/lib/supabase';

import { healthConnectSource } from './healthConnect';
import { healthKitSource } from './healthKit';
import { knownImports, localActivityRanges, saveImport, type ImportRow } from './importStore';
import { fetchImportApps } from './syncApi';
import { readSourceSettings, writeSourceSettings } from './syncSettings';
import {
  decideWorkout,
  importName,
  importUpload,
  skipReasonForError,
  type WorkoutDecision,
} from './workoutImport';
import type { Workout, WorkoutSource } from './workoutSource';

// Reads new workouts from the turned-on source and uploads them through upload_activity. Runs when the app comes to
// the front (quietly: a workout whose route needs the player's OK waits) and from "Sync now" (interactive: the store
// asks for each waiting route). Never runs for a source the player hasn't turned on.

/** This phone's health store: Health Connect on Android, HealthKit on iOS. */
export const workoutSource: WorkoutSource | null = healthConnectSource ?? healthKitSource;

export type SyncOutcome =
  | { kind: 'off' }
  | { kind: 'noAccess' }
  | { kind: 'failed' }
  | { kind: 'done'; added: number; skipped: number };

const listeners = new Set<() => void>();

export function subscribeWorkoutSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify(): void {
  for (const listener of listeners) listener();
}

// A workout in these states is looked at again next sync; any other state is final.
const openStates: ReadonlySet<string> = new Set(['pending', 'waiting_route']);

let running: Promise<SyncOutcome> | null = null;
// Bumped when the signed-in session's sync stops (sign out): a sync still running then writes nothing more.
let generation = 0;

/** One sync at a time; "Sync now" during a quiet sync runs again afterwards so it can ask for routes. */
export function syncWorkouts(interactive: boolean): Promise<SyncOutcome> {
  const previous = running ?? Promise.resolve<SyncOutcome>({ kind: 'off' });
  if (running && !interactive) return running;
  const next = previous
    .catch(() => undefined)
    .then(() => runSync(interactive))
    .catch((error: unknown): SyncOutcome => {
      logCode('Workout sync failed', error);
      return { kind: 'failed' };
    })
    .finally(() => {
      if (running === next) running = null;
      notify();
    });
  running = next;
  return next;
}

/** Quiet sync now and whenever the app comes back to the front or online; the returned function stops it (sign out). */
export function startWorkoutSync(): () => void {
  void syncWorkouts(false);
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void syncWorkouts(false);
  });
  const stopReconnect = onReconnect(() => void syncWorkouts(false));
  return () => {
    generation += 1;
    subscription.remove();
    stopReconnect();
  };
}

async function runSync(interactive: boolean): Promise<SyncOutcome> {
  const started = generation;
  const source = workoutSource;
  if (!source) return { kind: 'off' };
  const enabled = await readSourceSettings(source.id);
  if (!enabled) return { kind: 'off' };
  if ((await source.status()) !== 'ready') return { kind: 'noAccess' };

  const trusted = new Set((await fetchImportApps(supabase, source.id)).map((app) => app.appId));
  const db = await getActivityDb();
  const known = await knownImports(db);
  const nowMs = Date.now();
  const local = await localActivityRanges(db, nowMs);
  const done = new Set(
    [...known].flatMap(([recordId, row]) => (openStates.has(row.state) ? [] : [recordId])),
  );
  const workouts = (await source.workouts(enabled.enabledAtMs, nowMs, done)).filter(
    // Only workouts that started after the source was turned on (no backfill).
    (workout) => workout.startedAtMs >= enabled.enabledAtMs,
  );

  let added = 0;
  let skipped = 0;
  for (const workout of workouts) {
    if (generation !== started) return { kind: 'off' };
    const before = known.get(workout.recordId);
    if (before && !openStates.has(before.state)) continue;
    const decision = await decide(source, workout, trusted, local, interactive);
    const row: ImportRow = {
      recordId: workout.recordId,
      source: source.id,
      clientId: before?.clientId ?? randomUUID(),
      state: 'ignored',
      reason: null,
      appId: workout.appId,
      type: workout.type,
      startedAtMs: workout.startedAtMs,
      endedAtMs: workout.endedAtMs,
    };
    const result = await apply(row, workout, decision);
    if (result === 'retry') {
      // Offline or a server hiccup: stop here, keep the cursor, try again next sync.
      return { kind: 'failed' };
    }
    if (result === 'added') {
      added += 1;
      local.push({ startMs: workout.startedAtMs, endMs: workout.endedAtMs });
    }
    if (result === 'skipped') skipped += 1;
  }

  if (generation !== started) return { kind: 'off' };
  await writeSourceSettings(source.id, { ...enabled, lastSyncAtMs: nowMs });
  return { kind: 'done', added, skipped };
}

async function decide(
  source: WorkoutSource,
  workout: Workout,
  trusted: ReadonlySet<string>,
  local: { startMs: number; endMs: number }[],
  interactive: boolean,
): Promise<WorkoutDecision | { kind: 'wait' }> {
  const decision = decideWorkout(workout, trusted, local);
  if (decision.kind !== 'needsRoute') return decision;
  if (!interactive) return { kind: 'wait' };
  const fixes = await source.askForRoute(workout.recordId);
  return fixes
    ? decideWorkout(workout, trusted, local, fixes)
    : { kind: 'skip', reason: 'route_not_shared' };
}

type Applied = 'added' | 'skipped' | 'none' | 'retry';

async function apply(
  row: ImportRow,
  workout: Workout,
  decision: WorkoutDecision | { kind: 'wait' },
): Promise<Applied> {
  const db = await getActivityDb();
  switch (decision.kind) {
    case 'ignore':
      await saveImport(db, row);
      return 'none';
    case 'wait':
    case 'needsRoute':
      await saveImport(db, { ...row, state: 'waiting_route' });
      return 'none';
    case 'skip':
      await saveImport(db, { ...row, state: 'skipped', reason: decision.reason });
      return 'skipped';
    case 'upload': {
      const fallback = autoName(workout.startedAtMs, decision.type, currentStrings());
      const upload = importUpload(
        workout,
        decision,
        row.clientId,
        row.source,
        importName(workout.title, fallback),
      );
      if (!upload) {
        await saveImport(db, { ...row, state: 'skipped', reason: 'invalid' });
        return 'skipped';
      }
      // Saved before sending, so a lost answer is retried under the same client id (the server is idempotent).
      await saveImport(db, { ...row, state: 'pending' });
      try {
        await uploadTrail(supabase, upload, currentAppBuild());
      } catch (error) {
        const reason = skipReasonForError(error);
        if (reason === null) {
          logCode('Import upload failed', error);
          return 'retry';
        }
        await saveImport(db, { ...row, state: 'skipped', reason });
        return 'skipped';
      }
      await saveImport(db, { ...row, state: 'imported' });
      return 'added';
    }
  }
}
