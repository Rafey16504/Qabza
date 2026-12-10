/** What a watch reports back: its channel is live, or it failed (it is dead then: nothing more arrives on it). */
export interface WatchHandlers {
  onSubscribed: () => void;
  onError: (error: unknown) => void;
}

export interface KeepWatchingOptions {
  /** A reopened channel is live again: whatever it missed while down should be fetched now. */
  onRecovered: () => void;
  onError: (error: unknown) => void;
  firstRetryMs?: number;
  maxRetryMs?: number;
}

/**
 * Keeps a Realtime watch alive: `open` starts one and returns its stop function; when its channel fails (no network,
 * the socket dropped), it is stopped and opened again after a wait that doubles from firstRetryMs up to maxRetryMs.
 * Without this a channel that failed once (the phone lost signal) stays dead until the screen remounts.
 */
export function keepWatching(
  open: (handlers: WatchHandlers) => () => void,
  { onRecovered, onError, firstRetryMs = 5_000, maxRetryMs = 60_000 }: KeepWatchingOptions,
): () => void {
  let stopped = false;
  let failures = 0;
  let stopCurrent: (() => void) | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;

  const start = (): void => {
    const channel = { live: true };
    const stop = open({
      onSubscribed: () => {
        if (stopped || !channel.live) return;
        if (failures > 0) onRecovered();
        failures = 0;
      },
      onError: (error) => {
        if (stopped || !channel.live) return;
        channel.live = false;
        onError(error);
        stopCurrent?.();
        stopCurrent = null;
        const waitMs = Math.min(maxRetryMs, firstRetryMs * 2 ** failures);
        failures += 1;
        retry = setTimeout(() => {
          retry = null;
          if (!stopped) start();
        }, waitMs);
      },
    });
    // A watch that failed before `open` returned is stopped here.
    if (channel.live) stopCurrent = stop;
    else stop();
  };

  start();
  return () => {
    stopped = true;
    if (retry !== null) clearTimeout(retry);
    stopCurrent?.();
    stopCurrent = null;
  };
}
