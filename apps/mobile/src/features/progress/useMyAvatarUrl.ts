import { useCallback } from 'react';

import { useAuth } from '@/features/auth/authContext';
import { supabase } from '@/lib/supabase';
import { useRemote } from '@/lib/useRemote';

import { avatarUrl } from './avatarApi';

// No picture is the common case (the signed URL call fails for a missing file): the initial shows instead.
const quiet = () => undefined;

/** The player's own picture for small spots (the Capture top bar); reloaded when the screen comes into view. */
export function useMyAvatarUrl(): string | undefined {
  const { profile } = useAuth();
  const userId = profile?.id ?? null;
  const load = useCallback(
    async () => (userId ? await avatarUrl(supabase, userId).catch(() => undefined) : undefined),
    [userId],
  );
  return useRemote(load, quiet).data ?? undefined;
}
