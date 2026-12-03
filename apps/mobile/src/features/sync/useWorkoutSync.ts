import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getActivityDb } from '@/features/activity/activityDb';
import { logCode } from '@/lib/logCode';

import { countWaitingRoutes } from './importStore';
import { readSourceSettings, writeSourceSettings, type SourceSettings } from './syncSettings';
import type { SourceId, SourceStatus } from './workoutSource';
import { subscribeWorkoutSync, syncWorkouts, workoutSource, type SyncOutcome } from './workoutSync';

export type SyncMessage = SyncOutcome | { kind: 'denied' } | { kind: 'checkFailed' };

export interface WorkoutSyncState {
  /** This phone's store (Health Connect / HealthKit); null where there's none. */
  sourceId: SourceId | null;
  /** Null while checking. */
  status: SourceStatus | null;
  /** Null when the player hasn't turned the source on. */
  settings: SourceSettings | null;
  waitingRoutes: number;
  busy: boolean;
  message: SyncMessage | null;
  turnOn: () => void;
  turnOff: () => void;
  syncNow: () => void;
  openSettings: () => void;
}

/** The Watches and apps screen: the source's state on this phone, turning it on / off, and Sync now. */
export function useWorkoutSync(): WorkoutSyncState {
  const source = workoutSource;
  const [status, setStatus] = useState<SourceStatus | null>(null);
  const [settings, setSettings] = useState<SourceSettings | null>(null);
  const [waitingRoutes, setWaitingRoutes] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<SyncMessage | null>(null);
  const requestRef = useRef(0);

  const reload = useCallback(() => {
    if (!source) return;
    const request = ++requestRef.current;
    Promise.all([
      source.status(),
      readSourceSettings(source.id),
      getActivityDb().then(countWaitingRoutes),
    ]).then(
      ([nextStatus, nextSettings, waiting]) => {
        if (request !== requestRef.current) return;
        setStatus(nextStatus);
        setSettings(nextSettings);
        setWaitingRoutes(waiting);
      },
      (error: unknown) => {
        if (request !== requestRef.current) return;
        logCode('Sync status check failed', error);
        setMessage({ kind: 'checkFailed' });
      },
    );
  }, [source]);

  useFocusEffect(reload);
  useEffect(() => subscribeWorkoutSync(reload), [reload]);

  const sync = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    setMessage(await syncWorkouts(true));
    setBusy(false);
  }, []);

  const turnOn = useCallback(() => {
    if (!source) return;
    setBusy(true);
    setMessage(null);
    void (async () => {
      try {
        if (!(await source.requestAccess())) {
          setMessage({ kind: 'denied' });
          return;
        }
        const current = await readSourceSettings(source.id);
        // Kept if already on (e.g. access was given back): the "only new workouts" line doesn't move.
        await writeSourceSettings(
          source.id,
          current ?? { enabledAtMs: Date.now(), lastSyncAtMs: null },
        );
        reload();
      } catch (error) {
        logCode('Turning on workout sync failed', error);
        setMessage({ kind: 'checkFailed' });
      } finally {
        setBusy(false);
      }
    })();
  }, [reload, source]);

  const turnOff = useCallback(() => {
    if (!source) return;
    setMessage(null);
    void writeSourceSettings(source.id, null).then(reload);
  }, [reload, source]);

  return {
    sourceId: source?.id ?? null,
    status,
    settings,
    waitingRoutes,
    busy,
    message,
    turnOn,
    turnOff,
    syncNow: useCallback(() => {
      void sync();
    }, [sync]),
    openSettings: useCallback(() => {
      source?.openSettings();
    }, [source]),
  };
}
