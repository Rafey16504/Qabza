import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { BackgroundAccess } from './engine/RecorderEngine';
import { recorderEngine } from './recorder';
import { readBackgroundAsked, readLocationAsked } from './recordOptions';

export interface BackgroundAccessState {
  background: BackgroundAccess | 'checking';
  backgroundAsked: boolean;
  locationAsked: boolean;
  /** Read again (after a question was answered here). Returning from Settings re-reads on its own. */
  refresh: () => void;
}

/** Screen-off (background location) access and the remembered one-time answers, for the recorder and its settings. */
export function useBackgroundAccess(): BackgroundAccessState {
  const [state, setState] = useState<Omit<BackgroundAccessState, 'refresh'>>({
    background: 'checking',
    backgroundAsked: false,
    locationAsked: false,
  });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => {
    setRevision((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const read = () => {
      void Promise.all([
        // A permission we can't read counts as allowed: it never blocks or nags.
        recorderEngine.getBackgroundAccess().catch(() => 'granted' as const),
        readBackgroundAsked(),
        readLocationAsked(),
      ]).then(([background, backgroundAsked, locationAsked]) => {
        if (active) setState({ background, backgroundAsked, locationAsked });
      });
    };
    read();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') read();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [revision]);

  return { ...state, refresh };
}
