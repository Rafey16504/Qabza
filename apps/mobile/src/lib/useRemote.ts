import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

export interface RemoteState<T> {
  /**
   * What the current `load` returned: null until it answers (so a list never shows the previous filter's rows), and
   * kept when a later refresh of the same `load` fails.
   */
  data: T | null;
  failed: boolean;
  refresh: () => void;
}

/**
 * Loads server data on focus and whenever `load` changes (wrap it in useCallback with its inputs). Only the newest
 * request's answer is kept, so switching boards fast never shows an older board. `onError` logs (keep it stable).
 */
export function useRemote<T>(
  load: () => Promise<T>,
  onError: (error: unknown) => void,
): RemoteState<T> {
  const [answer, setAnswer] = useState<{ load: () => Promise<T>; value: T } | null>(null);
  const [failed, setFailed] = useState(false);
  const requestRef = useRef(0);

  const refresh = useCallback(() => {
    const request = ++requestRef.current;
    load().then(
      (next) => {
        if (request !== requestRef.current) return;
        setAnswer({ load, value: next });
        setFailed(false);
      },
      (error: unknown) => {
        if (request !== requestRef.current) return;
        onError(error);
        setFailed(true);
      },
    );
  }, [load, onError]);

  useFocusEffect(refresh);

  return { data: answer?.load === load ? answer.value : null, failed, refresh };
}
