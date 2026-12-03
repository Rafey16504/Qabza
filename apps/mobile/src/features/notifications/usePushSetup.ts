import { router } from 'expo-router';
import { useEffect } from 'react';

import { useStrings } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { onPushOpened, showPushesInForeground } from './pushClient';
import { pushTarget } from './pushData';
import { refreshPushToken } from './pushRegistration';

/** Signed in (the tabs): keep this phone's token current and open what a tapped push is about. */
export function usePushSetup(): void {
  const t = useStrings();
  const channels = t.notifications.channels;

  useEffect(() => {
    void refreshPushToken(supabase, channels);
  }, [channels]);

  useEffect(() => {
    showPushesInForeground();
    return onPushOpened((data) => {
      router.push(pushTarget(data), { withAnchor: true });
    });
  }, []);
}
