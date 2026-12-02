import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getActivityDb } from '@/features/activity/activityDb';
import { logCode } from '@/lib/logCode';

import { healthConnectSource } from './healthConnect';
import { countWaitingRoutes } from './importStore';
import { readSyncSettings, writeSyncSettings, type SourceSettings } from './syncSettings';
import type { SourceStatus } from './workoutSource';
import { subscribeWorkoutSync, syncWorkouts, type SyncOutcome } from './workoutSync';

export type SyncMessage = SyncOutcome | { kind: 'denied' } | { kind: 'checkFailed' };

export interface WorkoutSyncState {
  /** Null while checking (or on iOS, where there's no source yet). */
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
  const source = healthConnectSource;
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
      readSyncSettings(),
      getActivityDb().then(countWaitingRoutes),
    ]).then(
      ([nextStatus, nextSettings, waiting]) => {
        if (request !== requestRef.current) return;
        setStatus(nextStatus);
        setSettings(nextSettings.healthConnect);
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
        const current = await readSyncSettings();
        // Kept if already on (e.g. access was given back): the "only new workouts" line doesn't move.
        const enabled = current.healthConnect ?? { enabledAtMs: Date.now(), lastSyncAtMs: null };
        await writeSyncSettings({ ...current, healthConnect: enabled });
        reload();
      } catch (error) {
        logCode('Turning on Health Connect failed', error);
        setMessage({ kind: 'checkFailed' });
      } finally {
        setBusy(false);
      }
    })();
  }, [reload, source]);

  const turnOff = useCallback(() => {
    setMessage(null);
    void readSyncSettings()
      .then((current) => writeSyncSettings({ ...current, healthConnect: null }))
      .then(reload);
  }, [reload]);

  return {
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
