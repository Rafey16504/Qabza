import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/features/auth/authContext';

import { logCode } from '@/lib/logCode';
import { onReconnect } from '@/lib/network';
import { supabase } from '@/lib/supabase';

import { cacheProfileStats, readCachedProfileStats } from './historyCache';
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
  const answeredRef = useRef(false);
  const { profile } = useAuth();
  const userId = profile?.id ?? null;

  const refresh = useCallback(() => {
    const request = ++requestRef.current;
    fetchProfileStats(supabase).then(
      (next) => {
        if (request !== requestRef.current) return;
        answeredRef.current = true;
        setStats(next);
        if (userId) void cacheProfileStats(userId, next);
        setFailed(false);
      },
      (error: unknown) => {
        if (request !== requestRef.current) return;
        logCode('Profile stats fetch failed', error);
        setFailed(true);
      },
    );
  }, [userId]);

  // The phone's copy until the server answers (offline launch); back online, load again.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void readCachedProfileStats(userId).then((saved) => {
      if (!cancelled && saved && !answeredRef.current) setStats(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => onReconnect(refresh), [refresh]);

  return { stats, failed, refresh };
}
