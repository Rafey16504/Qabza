import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getActivityDb } from './activityDb';
import { createClaimEstimator, type ClaimEstimator } from './claimEstimate';
import { getPointsAfter } from './activityStore';
import { recorderConfig } from './recorderConfig';
import type { LocalActivity, StoredPoint } from './types';

interface LiveTrail {
  points: StoredPoint[];
  /** When this screen last saw a new fix of the current segment arrive (device clock), for the gap banner. */
  lastFixAtMs: number | null;
  nowMs: number;
  /** The live claim estimate (claimEstimate.ts), fed with each new batch of points. */
  claimEstimateM2: number;
}

interface TrailState extends LiveTrail {
  activityId: string | null;
}

/**
 * Reads the activity's points from SQLite (the background task writes them) and ticks the clock once a second
 * while the app is open. Only new rows are read each tick, and only they feed the claim estimate.
 */
export function useLiveTrail(activity: LocalActivity | null): LiveTrail {
  const activityId = activity?.id ?? null;
  const live = activity !== null && activity.status !== 'finished';
  const segment = activity?.segment ?? 0;
  const type = activity?.type ?? 'walk';
  const [state, setState] = useState<TrailState>(() => ({
    activityId: null,
    points: [],
    lastFixAtMs: null,
    nowMs: Date.now(),
    claimEstimateM2: 0,
  }));
  const lastIdRef = useRef<{ activityId: string | null; lastId: number; estimate: ClaimEstimator }>(
    {
      activityId: null,
      lastId: 0,
      estimate: createClaimEstimator('walk'),
    },
  );

  useEffect(() => {
    if (activityId === null) return;
    let cancelled = false;
    const read = async () => {
      if (lastIdRef.current.activityId !== activityId) {
        lastIdRef.current = { activityId, lastId: 0, estimate: createClaimEstimator(type) };
      }
      const after = lastIdRef.current.lastId;
      const fresh = await getPointsAfter(await getActivityDb(), activityId, after);
      if (cancelled || lastIdRef.current.lastId !== after) return;
      const last = fresh.at(-1);
      if (last) lastIdRef.current.lastId = last.id;
      lastIdRef.current.estimate.add(fresh);
      const claimEstimateM2 = lastIdRef.current.estimate.areaM2();
      const nowMs = Date.now();
      const sawFix = fresh.some((p) => p.segment === segment);
      setState((prev) => {
        const base = prev.activityId === activityId ? prev : { points: [], lastFixAtMs: null };
        return {
          activityId,
          points: fresh.length > 0 ? [...base.points, ...fresh] : base.points,
          lastFixAtMs: sawFix ? nowMs : base.lastFixAtMs,
          nowMs,
          claimEstimateM2,
        };
      });
    };
    const tick = () => {
      read().catch((error: unknown) => {
        console.warn('Reading the live trail failed', error);
      });
    };
    tick();
    if (!live) {
      return () => {
        cancelled = true;
      };
    }
    const interval = setInterval(tick, recorderConfig.liveRefreshIntervalMs);
    // Coming back to the foreground: catch up straight away instead of waiting for the next tick.
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') tick();
    });
    return () => {
      cancelled = true;
      clearInterval(interval);
      subscription.remove();
    };
  }, [activityId, live, segment, type]);

  // A trail read for another (or no) activity is stale: show nothing until this one's first read lands.
  if (state.activityId !== activityId || activityId === null) {
    return { points: [], lastFixAtMs: null, nowMs: state.nowMs, claimEstimateM2: 0 };
  }
  return state;
}
