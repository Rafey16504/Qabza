import { useEffect, useState } from 'react';

import type { ActivityState } from './activityContext';
import { recorderConfig } from './recorderConfig';

/** The loop to show on screen: the latest one, for loopMessageMs after it closed. */
export function useRecentLoop(loop: ActivityState['closedLoop']): ActivityState['closedLoop'] {
  const [hiddenId, setHiddenId] = useState<number | null>(null);
  useEffect(() => {
    if (loop === null) return;
    const timer = setTimeout(() => {
      setHiddenId(loop.id);
    }, recorderConfig.loopMessageMs);
    return () => {
      clearTimeout(timer);
    };
  }, [loop]);
  return loop !== null && loop.id !== hiddenId ? loop : null;
}
