import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

import { project } from './claimGrid';
import { fetchMyCellsNear } from './landApi';
import { liveClaimPosition, setLiveClaimLand } from './liveClaim';
import { recorderConfig } from './recorderConfig';

const checkEveryMs = 15_000;
const retryAfterFailMs = 60_000;

/**
 * Keeps the estimate's land fence fed while an activity records with the app running: the player's own cells around
 * the trail's last fix, fetched again once the trail moves estimateLandRefetchM from where they were fetched. Offline
 * (or with the app killed) the estimate simply has no land: it is only an estimate.
 */
export function useLiveClaimLand(activityId: string | null): void {
  useEffect(() => {
    if (activityId === null) return;
    let fetchedAt: { x: number; y: number } | null = null;
    let busy = false;
    let failedAtMs = -Infinity;
    let stopped = false;
    setLiveClaimLand(new Set());

    const check = () => {
      const position = liveClaimPosition(activityId);
      if (busy || position === null || Date.now() - failedAtMs < retryAfterFailMs) return;
      const at = project(position);
      if (
        fetchedAt !== null &&
        Math.hypot(at.x - fetchedAt.x, at.y - fetchedAt.y) < recorderConfig.estimateLandRefetchM
      ) {
        return;
      }
      busy = true;
      fetchMyCellsNear(supabase, position, recorderConfig.estimateLandFetchRadiusM)
        .then((cells) => {
          if (stopped) return;
          fetchedAt = at;
          setLiveClaimLand(cells);
        })
        .catch((cause: unknown) => {
          failedAtMs = Date.now();
          console.warn('Land for the estimate failed', cause);
        })
        .finally(() => {
          busy = false;
        });
    };

    check();
    const timer = setInterval(check, checkEveryMs);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [activityId]);
}
