import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

import { fetchProfile, updateDisplayName, type Profile } from './api';
import { AuthContext, type AuthState, type AuthStatus } from './authContext';

interface ProfileResult {
  userId: string;
  profile: Profile | null;
  error: unknown;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [profileResult, setProfileResult] = useState<ProfileResult | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // Fires INITIAL_SESSION with the stored session (or null) right away, then every sign-in / sign-out / refresh.
    // Keep this callback synchronous: awaiting other Supabase calls inside it can deadlock the auth client.
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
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
    fetchProfile(supabase, userId).then(
      (profile) => {
        if (!cancelled) setProfileResult({ userId, profile, error: null });
      },
      (error: unknown) => {
        if (!cancelled) setProfileResult({ userId, profile: null, error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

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
      setProfileResult({ userId, profile: { id: userId, displayName }, error: null });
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
