import { useCallback, useRef, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { fetchProfileStats, type ProfileStats } from './historyApi';

export interface ProfileStatsState {
  /** Null until the first load succeeds. */
  stats: ProfileStats | null;
  /** The last load failed; earlier stats (if any) stay shown. */
  failed: boolean;
  refresh: () => void;
}

export function useProfileStats(): ProfileStatsState {
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [failed, setFailed] = useState(false);
  const requestRef = useRef(0);

  const refresh = useCallback(() => {
    const request = ++requestRef.current;
    fetchProfileStats(supabase).then(
      (next) => {
        if (request !== requestRef.current) return;
        setStats(next);
        setFailed(false);
      },
      (error: unknown) => {
        if (request !== requestRef.current) return;
        logCode('Profile stats fetch failed', error);
        setFailed(true);
      },
    );
  }, []);

  return { stats, failed, refresh };
}
