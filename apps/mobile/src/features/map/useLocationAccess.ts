import { useForegroundPermissions } from 'expo-location';
import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';

import { toLocationAccess } from './locationAccess';

/** Foreground ("while using the app") location only. Background permission is asked in step 6, at first record. */
export function useLocationAccess() {
  const [permission, request, refresh] = useForegroundPermissions();

  // Coming back from the settings app may have changed the answer.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      subscription.remove();
    };
  }, [refresh]);

  return {
    access: toLocationAccess(permission),
    /** Shows the system prompt (if it still can) and says whether location is now allowed. */
    request: async () => (await request()).granted,
    openSettings: () => Linking.openSettings(),
  };
}
