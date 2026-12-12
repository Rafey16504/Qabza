import { useSyncExternalStore } from 'react';

// A JS crash used to leave a blank grey screen with the process alive (26b-4 item 19). Fatal errors from outside
// rendering (event handlers, timers) come through the global handler below; render errors through CrashBoundary.
// Both end on CrashScreen (Restart). A recording survives: its fixes are already in SQLite and recovery offers it.

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;

let crashed = false;
const listeners = new Set<() => void>();

export function markCrashed(): void {
  if (crashed) return;
  crashed = true;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCrashed(): boolean {
  return useSyncExternalStore(subscribe, () => crashed);
}

/**
 * The handler for React Native's ErrorUtils: a fatal error is reported and shows the crash screen instead of going to
 * the default handler (which tears the React instance down); anything else goes on to the previous handler.
 */
export function crashHandler(
  previous: GlobalHandler,
  report: (error: unknown) => void,
): GlobalHandler {
  return (error, isFatal) => {
    if (!isFatal) {
      previous(error, isFatal);
      return;
    }
    report(error);
    markCrashed();
  };
}

/** Release builds only: in development the red error screen is more useful. */
export function installCrashHandler(report: (error: unknown) => void): void {
  if (__DEV__) return;
  ErrorUtils.setGlobalHandler(crashHandler(ErrorUtils.getGlobalHandler(), report));
}
