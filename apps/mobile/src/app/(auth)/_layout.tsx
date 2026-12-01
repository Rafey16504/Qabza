import { Stack } from 'expo-router/stack';

import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

// The welcome screen opens the signed-out stack (and is where signing out lands).
export const unstable_settings = { initialRouteName: 'welcome' };

// Signed-out stack. Google and Apple sign-in (step 27) add their buttons to sign-in.tsx; no new routes needed.
export default function AuthLayout() {
  const { stackScreenOptions } = useTheme();
  const t = useStrings();
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerTitle: '' }}>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="verify" options={{ headerBackTitle: t.auth.verifyBack }} />
    </Stack>
  );
}
