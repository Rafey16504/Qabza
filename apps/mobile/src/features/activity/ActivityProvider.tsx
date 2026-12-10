import * as Haptics from 'expo-haptics';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';

import { fetchZones } from '@/features/privacy/privacyApi';
import { pointsForHealth, saveToHealth } from '@/features/sync/healthExport';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { supabase } from '@/lib/supabase';

import { ActivityContext, type ActivityState, type RecorderPhase } from './activityContext';
import { isGpsLost } from './gapDetector';
import { useLiveClaimLand } from './useLiveClaimLand';
import { onLoopClosed, setLiveClaimZones } from './liveClaim';
import {
  pauseRecording,
  recoverActivity,
  resumeRecording,
  saveRecording,
  startActivity,
} from './recorder';
import { isStationary } from './stationary';
import { activeElapsedMs, trailDistanceM } from './stats';
import type { LocalActivity } from './types';
import { kickUploads, startUploadQueue } from './uploadQueue';
import { useLiveActivity } from './useLiveActivity';
import { useLiveSteps } from './useLiveSteps';
import { useLiveTrail } from './useLiveTrail';

/** Recorder state for the tabs: recovers an unfinished activity at launch and runs the live screen's data. */
export function ActivityProvider({ children }: { children: ReactNode }) {
  const t = useStrings();
  const [phase, setPhase] = useState<RecorderPhase>('loading');
  const [activity, setActivity] = useState<LocalActivity | null>(null);
  const [busy, setBusy] = useState(false);
  // The failed action, not its sentence: the message is looked up in the current language when shown.
  const [failed, setFailed] = useState<keyof typeof t.record.failed | null>(null);
  const trail = useLiveTrail(activity);
  const [closedLoop, setClosedLoop] = useState<ActivityState['closedLoop']>(null);

  const run = async (action: keyof typeof t.record.failed, task: () => Promise<void>) => {
    setBusy(true);
    setFailed(null);
    try {
      await task();
    } catch (cause) {
      console.warn(`Activity ${action} failed`, cause);
      setFailed(action);
    } finally {
      setBusy(false);
    }
  };

  const enter = (next: LocalActivity) => {
    setActivity(next);
    setPhase(next.status === 'finished' ? 'finished' : 'active');
  };

  // Take the activity as an argument so the launch alert's buttons act on the recovered one, not a stale render's.
  const resumeThis = (target: LocalActivity) =>
    run('resume', async () => {
      enter(await resumeRecording(target));
    });
  // Finish always goes through the save screen (name, note): pause first if it's still recording.
  const reviewThis = (target: LocalActivity) =>
    run('finish', async () => {
      const paused = target.status === 'recording' ? await pauseRecording(target) : target;
      setActivity(paused);
      setPhase('reviewing');
    });

  const offerRecovery = useEffectEvent((open: LocalActivity) => {
    Alert.alert(
      t.record.recoverTitle,
      t.record.recoverBody(t.activityTypes.noun[open.type]),
      [
        { text: t.record.finish, onPress: () => void reviewThis(open) },
        { text: t.record.resume, onPress: () => void resumeThis(open) },
      ],
      { cancelable: false },
    );
  });

  // Uploads finished activities while the signed-in tabs are mounted (sign out unmounts them and stops it).
  useEffect(() => startUploadQueue(), []);

  // Once per launch: line the engine up with SQLite and offer to resume or finish an interrupted activity.
  useEffect(() => {
    recoverActivity()
      .then((recovery) => {
        if (recovery.kind === 'none') {
          setPhase('idle');
          return;
        }
        setActivity(recovery.activity);
        setPhase(recovery.kind === 'running' ? 'active' : 'interrupted');
        if (recovery.kind === 'interrupted') offerRecovery(recovery.activity);
      })
      .catch((cause: unknown) => {
        console.warn('Activity recovery failed', cause);
        setFailed('recover');
        setPhase('idle');
      });
  }, []);

  // The estimate leaves out the player's own privacy zones: loaded once per recording (none offline: still an estimate).
  const activityId = activity?.id ?? null;
  useEffect(() => {
    if (activityId === null) return;
    fetchZones(supabase)
      .then((zones) => {
        setLiveClaimZones(zones.map((zone) => ({ center: zone.center, radiusM: zone.radiusM })));
      })
      .catch((cause: unknown) => {
        console.warn('Privacy zones for the estimate failed', cause);
      });
  }, [activityId]);
  useLiveClaimLand(activityId);

  // A loop closed with the app open: one haptic, a spoken message and the on-screen one (liveClaim checks the option;
  // with the app in the background it posts a notification instead).
  const showLoop = useEffectEvent((areaM2: number) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility(
      t.record.loopClosedSpoken(formatArea(areaM2, t.units)),
    );
    setClosedLoop((prev) => ({ id: (prev?.id ?? 0) + 1, areaM2 }));
  });
  useEffect(
    () =>
      onLoopClosed((loop) => {
        showLoop(loop.areaM2);
      }),
    [],
  );

  const recording = activity?.status === 'recording';
  const gpsLost =
    phase === 'active' &&
    isGpsLost(
      {
        recording,
        runStartedAtMs: activity?.runStartedAtMs ?? null,
        lastFixAtMs: trail.lastFixAtMs,
      },
      trail.nowMs,
    );

  const announceGpsLost = useEffectEvent(() => {
    AccessibilityInfo.announceForAccessibility(t.record.gpsLostAnnounce);
  });
  useEffect(() => {
    if (gpsLost) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      announceGpsLost();
    }
  }, [gpsLost]);

  const distanceM = activity ? trailDistanceM(trail.points, activity.type) : 0;
  const elapsedMs = activity ? activeElapsedMs(activity, trail.nowMs) : 0;
  const steps = useLiveSteps(activity, trail.points);
  useLiveActivity({
    phase,
    activity,
    distanceM,
    elapsedMs,
    claimEstimateM2: trail.claimEstimateM2,
  });

  const value: ActivityState = {
    phase,
    activity,
    points: trail.points,
    distanceM,
    elapsedMs,
    steps,
    claimEstimateM2: trail.claimEstimateM2,
    closedLoop,
    stationary:
      phase === 'active' &&
      !gpsLost &&
      activity !== null &&
      isStationary(
        trail.points,
        { recording, segment: activity.segment, runStartedAtMs: activity.runStartedAtMs },
        trail.nowMs,
      ),
    gpsLost,
    busy,
    error: failed === null ? null : t.record.failed[failed],
    start: (type) =>
      run('start', async () => {
        enter(await startActivity(type));
      }),
    pause: () =>
      run('pause', async () => {
        if (activity) enter(await pauseRecording(activity));
      }),
    resume: async () => {
      if (activity) await resumeThis(activity);
    },
    review: async () => {
      if (activity) await reviewThis(activity);
    },
    save: (details) =>
      run('finish', async () => {
        if (!activity) return;
        const healthPoints = await pointsForHealth(activity).catch(() => null);
        const finished = await saveRecording(activity, details);
        enter(finished);
        kickUploads();
        void saveToHealth(finished, healthPoints);
      }),
    dismissSummary: () => {
      setActivity(null);
      setPhase('idle');
    },
  };

  return <ActivityContext value={value}>{children}</ActivityContext>;
}
