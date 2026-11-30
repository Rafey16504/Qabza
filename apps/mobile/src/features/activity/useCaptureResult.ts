import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import { fetchCaptureResult, watchCaptureResult, type CaptureResult } from './captureApi';

// Without Realtime (channel error, flaky network) the result is polled instead.
const pollEveryMs = 15_000;

function logCode(message: string, error: unknown): void {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  console.warn(message, code);
}

/** The capture result of a server activity once the worker has finished it; null until then. */
export function useCaptureResult(serverActivityId: string | null): CaptureResult | null {
  const [result, setResult] = useState<{ id: string; value: CaptureResult } | null>(null);

  useEffect(() => {
    if (serverActivityId === null) return;
    let cancelled = false;
    let poll: ReturnType<typeof setInterval> | null = null;
    const deliver = (value: CaptureResult): void => {
      if (cancelled) return;
      if (poll !== null) clearInterval(poll);
      poll = null;
      setResult({ id: serverActivityId, value });
    };
    const startPolling = (error: unknown): void => {
      logCode('Capture result channel failed, polling instead', error);
      if (cancelled || poll !== null) return;
      poll = setInterval(() => {
        fetchCaptureResult(supabase, serverActivityId).then(
          (value) => {
            if (value !== null) deliver(value);
          },
          (fetchError: unknown) => {
            logCode('Capture result fetch failed', fetchError);
          },
        );
      }, pollEveryMs);
    };
    const unwatch = watchCaptureResult(supabase, serverActivityId, deliver, startPolling);
    return () => {
      cancelled = true;
      if (poll !== null) clearInterval(poll);
      unwatch();
    };
  }, [serverActivityId]);

  return result !== null && result.id === serverActivityId ? result.value : null;
}
