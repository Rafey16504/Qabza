import { useEffect, useRef } from 'react';

import { useAuth } from '@/features/auth/authContext';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { watchOwnCaptures } from './territoryApi';

/**
 * Calls onCaptured whenever one of the signed-in player's activities finishes capture, while the caller is mounted.
 * The latest callback is used, so passing a new function each render doesn't resubscribe.
 */
export function useOwnCaptures(onCaptured: () => void): void {
  const ownerId = useAuth().session?.user.id ?? null;
  const callbackRef = useRef(onCaptured);
  useEffect(() => {
    callbackRef.current = onCaptured;
  });

  useEffect(() => {
    if (ownerId === null) return;
    return watchOwnCaptures(
      supabase,
      ownerId,
      () => {
        callbackRef.current();
      },
      (error: unknown) => {
        // Callers also refresh on focus or panning, so a dead channel only delays the update.
        logCode('Own capture channel failed', error);
      },
    );
  }, [ownerId]);
}
