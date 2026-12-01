import { useCallback, useEffect, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { fetchActivityDetail, type ActivityDetail } from './historyApi';

export type ActivityDetailState =
  | { status: 'loading' }
  | { status: 'ready'; activity: ActivityDetail }
  /** Not the player's, deleted, or never existed. */
  | { status: 'missing' }
  | { status: 'error' };

export function useActivityDetail(activityId: string): {
  state: ActivityDetailState;
  retry: () => void;
} {
  const [state, setState] = useState<ActivityDetailState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    fetchActivityDetail(supabase, activityId).then(
      (activity) => {
        if (current) setState(activity ? { status: 'ready', activity } : { status: 'missing' });
      },
      (error: unknown) => {
        if (!current) return;
        logCode('Activity detail fetch failed', error);
        setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [activityId, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { state, retry };
}
