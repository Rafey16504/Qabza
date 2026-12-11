import { useEffect } from 'react';

import { useStrings } from '@/i18n';

import { endLiveReadout, sendLiveReadout, type LiveReadout } from './liveReadout';

/**
 * Keeps the iOS Live Activity and Android's recording notification in step with the recorder while the app is open:
 * started with the activity, updated as it records, ended once it's saved or gone. A leftover from a killed app is
 * ended once recovery finds nothing unfinished. With the screen off the location task carries on (liveReadout.ts).
 */
export function useLiveActivity({ phase, activity, elapsedMs, claim }: LiveReadout): void {
  const t = useStrings();

  useEffect(() => {
    sendLiveReadout({ phase, activity, elapsedMs, claim }, t);
  }, [phase, activity, elapsedMs, claim, t]);

  // Sign out unmounts the recorder (and deletes local trails): nothing may stay on the Lock Screen.
  useEffect(() => endLiveReadout, []);
}
