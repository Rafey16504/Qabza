import { useEffect, useEffectEvent, useState } from 'react';

import { recorderConfig } from './recorderConfig';
import type { StatPoint } from './stats';
import { liveSteps } from './stepCount';
import type { LocalActivity } from './types';

/**
 * The step count for the screen (step 48): read from the phone every stepRefreshMs while recording, once while
 * paused (the save screen), and the stored total once finished. Null when the phone can't count steps or for cycling.
 */
export function useLiveSteps(
  activity: LocalActivity | null,
  points: readonly StatPoint[],
): number | null {
  const [read, setRead] = useState<{ activityId: string; steps: number | null } | null>(null);
  const activityId = activity?.id ?? null;
  const type = activity?.type ?? null;
  const status = activity?.status ?? null;
  // Reads the latest points without restarting the timer on every new fix.
  const readSteps = useEffectEvent((activityType: NonNullable<typeof type>) =>
    liveSteps(activityType, points),
  );

  useEffect(() => {
    if (activityId === null || type === null || status === null || status === 'finished') return;
    let cancelled = false;
    const tick = async () => {
      const steps = await readSteps(type);
      if (!cancelled) setRead({ activityId, steps });
    };
    void tick();
    const timer =
      status === 'recording' ? setInterval(() => void tick(), recorderConfig.stepRefreshMs) : null;
    return () => {
      cancelled = true;
      if (timer !== null) clearInterval(timer);
    };
  }, [activityId, type, status]);

  if (activity === null) return null;
  if (activity.status === 'finished') return activity.steps;
  return read?.activityId === activity.id ? read.steps : null;
}
