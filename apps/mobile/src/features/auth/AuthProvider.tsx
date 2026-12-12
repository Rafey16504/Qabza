import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { onReconnect } from '@/lib/network';
import { readStoredSession, supabase } from '@/lib/supabase';

import { fetchProfile, updateDisplayName, type Profile } from './api';
import { AuthContext, type AuthState, type AuthStatus } from './authContext';
import { cacheProfile, isMissingProfile, readCachedProfile } from './profileCache';

interface ProfileResult {
  userId: string;
  profile: Profile | null;
  error: unknown;
  /** Shown from the phone's copy while the server hasn't answered (offline launch); refreshed on reconnect. */
  fromCache: boolean;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [profileResult, setProfileResult] = useState<ProfileResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const authEventRef = useRef(0);

  useEffect(() => {
    // Fires INITIAL_SESSION with the stored session (or null) right away, then every sign-in / sign-out / refresh.
    // Keep this callback synchronous: awaiting other Supabase calls inside it can deadlock the auth client.
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const seq = ++authEventRef.current;
      if (event === 'INITIAL_SESSION' && !nextSession) {
        // Offline with an expired token Supabase says "no session" but keeps it stored: stay signed in on that copy.
        void readStoredSession().then((stored) => {
          if (seq !== authEventRef.current) return;
          setSession(stored);
          setSessionLoaded(true);
        });
        return;
      }
      setSession(nextSession);
      setSessionLoaded(true);
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    // A function, so the checks after each await aren't narrowed away.
    const stopped = () => cancelled;
    void (async () => {
      // The phone's copy first, so an offline launch opens at once; the server's answer replaces it.
      const cached = await readCachedProfile(userId);
      if (stopped()) return;
      if (cached) {
        setProfileResult((previous) =>
          previous?.userId === userId && !previous.fromCache
            ? previous
            : { userId, profile: cached, error: null, fromCache: true },
        );
      }
      try {
        const profile = await fetchProfile(supabase, userId);
        if (stopped()) return;
        setProfileResult({ userId, profile, error: null, fromCache: false });
        void cacheProfile(profile);
      } catch (error: unknown) {
        if (stopped()) return;
        // No network or server: keep the copy (or the fresher answer already shown). No copy: the error screen.
        if (cached && !isMissingProfile(error)) return;
        setProfileResult((previous) =>
          previous?.userId === userId && !previous.fromCache && !isMissingProfile(error)
            ? previous
            : { userId, profile: null, error, fromCache: false },
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  // Back online: load the profile again quietly (it may have come from the phone's copy).
  useEffect(() => {
    if (!userId) return;
    return onReconnect(() => {
      setReloadKey((key) => key + 1);
    });
  }, [userId]);

  // A result for a previous user (or a previous load) is ignored rather than reset inside the effect.
  const current = profileResult?.userId === userId ? profileResult : null;

  const reloadProfile = useCallback(() => {
    setProfileResult(null);
    setReloadKey((key) => key + 1);
  }, []);

  const saveDisplayName = useCallback(
    async (displayName: string) => {
      if (!userId) throw new Error('Not signed in');
      await updateDisplayName(supabase, userId, displayName);
      const profile = { id: userId, displayName };
      setProfileResult({ userId, profile, error: null, fromCache: false });
      void cacheProfile(profile);
    },
    [userId],
  );

  const value = useMemo<AuthState>(() => {
    let status: AuthStatus;
    if (!sessionLoaded) status = 'loading';
    else if (!session) status = 'signedOut';
    else if (!current) status = 'loading';
    else if (current.error !== null || !current.profile) status = 'profileError';
    else if (current.profile.displayName === null) status = 'needsOnboarding';
    else status = 'signedIn';
    return { status, session, profile: current?.profile ?? null, reloadProfile, saveDisplayName };
  }, [sessionLoaded, session, current, reloadProfile, saveDisplayName]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
