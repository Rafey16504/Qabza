import { useEffect, useRef } from 'react';

import { useAuth } from '@/features/auth/authContext';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { keepWatching } from './keepWatching';
import { watchOwnCaptures } from './territoryApi';

/**
 * Calls onCaptured whenever one of the signed-in player's activities finishes capture, while the caller is mounted.
 * The latest callback is used, so passing a new function each render doesn't resubscribe. A channel that fails (the
 * phone lost signal) is reopened with backoff, and onCaptured runs once it is live again, for what it missed.
 */
export function useOwnCaptures(onCaptured: () => void): void {
  const ownerId = useAuth().session?.user.id ?? null;
  const callbackRef = useRef(onCaptured);
  useEffect(() => {
    callbackRef.current = onCaptured;
  });

  useEffect(() => {
    if (ownerId === null) return;
    const captured = () => {
      callbackRef.current();
    };
    return keepWatching(
      ({ onSubscribed, onError }) =>
        watchOwnCaptures(supabase, ownerId, captured, onError, onSubscribed),
      {
        onRecovered: captured,
        onError: (error: unknown) => {
          logCode('Own capture channel failed', error);
        },
      },
    );
  }, [ownerId]);
}
