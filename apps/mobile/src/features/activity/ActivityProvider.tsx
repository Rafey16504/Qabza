import * as Haptics from 'expo-haptics';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';

import { useLocationServices } from '@/features/map/locationServices';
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
  discardRecording,
  pauseRecording,
  recordingTooShort,
  recoverActivity,
  restartLocation,
  resumeRecording,
  saveRecording,
  startActivity,
} from './recorder';
import { recorderConfig } from './recorderConfig';
import { isStationary } from './stationary';
import { activeElapsedMs, trailDistanceM } from './stats';
import type { LocalActivity } from './types';
import { kickUploads, startUploadQueue } from './uploadQueue';
import { useLiveActivity } from './useLiveActivity';
import { useLiveSteps } from './useLiveSteps';
import { useRecentLoop } from './useRecentLoop';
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
  const throwAway = async (target: LocalActivity) => {
    await discardRecording(target);
    setActivity(null);
    setPhase('idle');
  };
  // Finish goes through the save screen (name, note): pause first if it's still recording. Under the minimum distance
  // there is nothing to save: say so and drop it.
  const reviewThis = (target: LocalActivity) =>
    run('finish', async () => {
      if (await recordingTooShort(target)) {
        await throwAway(target);
        Alert.alert(
          t.record.tooShortTitle,
          t.record.tooShortBody(String(recorderConfig.minClaimDistanceM)),
        );
        return;
      }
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
  const recentLoop = useRecentLoop(closedLoop);
  useEffect(
    () =>
      onLoopClosed((loop) => {
        showLoop(loop.areaM2);
      }),
    [],
  );

  const recording = activity?.status === 'recording';
  const servicesOff = !useLocationServices(recording) && recording;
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

  // The phone's Location went off and on: ask for fixes again instead of trusting the old request to wake up.
  const wasOffRef = useRef(false);
  useEffect(() => {
    const cameBack = wasOffRef.current && !servicesOff;
    wasOffRef.current = servicesOff;
    if (!recording || !cameBack) return;
    restartLocation().catch((cause: unknown) => {
      console.warn('Restarting location failed', cause);
    });
  }, [recording, servicesOff]);

  const noFixes = gpsLost || servicesOff;
  const announceGpsLost = useEffectEvent(() => {
    AccessibilityInfo.announceForAccessibility(
      servicesOff ? t.record.servicesOffAnnounce : t.record.gpsLostAnnounce,
    );
  });
  useEffect(() => {
    if (noFixes) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      announceGpsLost();
    }
  }, [noFixes]);

  const distanceM = activity ? trailDistanceM(trail.points, activity.type) : 0;
  const elapsedMs = activity ? activeElapsedMs(activity, trail.nowMs) : 0;
  const steps = useLiveSteps(activity, trail.points);
  useLiveActivity({
    phase,
    activity,
    elapsedMs,
    claim: trail.claim,
  });

  const value: ActivityState = {
    phase,
    activity,
    points: trail.points,
    distanceM,
    elapsedMs,
    steps,
    claim: trail.claim,
    closedLoop: recentLoop,
    stationary:
      phase === 'active' &&
      !noFixes &&
      activity !== null &&
      isStationary(
        trail.points,
        { recording, segment: activity.segment, runStartedAtMs: activity.runStartedAtMs },
        trail.nowMs,
      ),
    gpsLost,
    servicesOff,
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
    discard: () =>
      run('discard', async () => {
        if (activity) await throwAway(activity);
      }),
    dismissSummary: () => {
      setActivity(null);
      setPhase('idle');
    },
  };

  return <ActivityContext value={value}>{children}</ActivityContext>;
}
