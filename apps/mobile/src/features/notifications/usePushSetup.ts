import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useStrings } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { localPushConfig } from './localPushes';
import { checkLocalPushes } from './localPushRunner';
import { onPushOpened, pushDelivery, showPushesInForeground } from './pushClient';
import { pushTarget } from './pushData';
import { refreshPushToken } from './pushRegistration';

/**
 * Signed in (the tabs): keep this phone's token current and open what a tapped push is about. iPhone builds without
 * APNs also check the bell while the app runs: at launch, on return to the app and every few minutes (timers keep
 * running in the background only while recording).
 */
export function usePushSetup(): void {
  const t = useStrings();
  const channels = t.notifications.channels;

  useEffect(() => {
    void refreshPushToken(supabase, channels);
  }, [channels]);

  useEffect(() => {
    if (pushDelivery !== 'local') return;
    const check = () => void checkLocalPushes(supabase, t);
    check();
    const timer = setInterval(check, localPushConfig.pollMs);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [t]);

  useEffect(() => {
    showPushesInForeground();
    return onPushOpened((data) => {
      router.push(pushTarget(data), { withAnchor: true });
    });
  }, []);
}
