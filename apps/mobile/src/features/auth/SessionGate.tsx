import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router/stack';
import { useEffect } from 'react';

import { useTheme } from '@/theme';

import { useAuth } from './authContext';

void SplashScreen.preventAutoHideAsync();

// Exactly one route group is reachable per auth status; Expo Router redirects when the status changes.
export function SessionGate() {
  const { colors } = useTheme();
  const { status, session } = useAuth();
  const restoring = status === 'loading' && !session;

  useEffect(() => {
    if (!restoring) SplashScreen.hide();
  }, [restoring]);

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Protected guard={status === 'signedOut' || restoring}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'loading' && !restoring}>
        <Stack.Screen name="loading" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'profileError'}>
        <Stack.Screen name="account-error" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'needsOnboarding'}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="tour" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="routes" />
        <Stack.Screen name="notifications" />
        <Stack.Screen
          name="record-options"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
          }}
        />
      </Stack.Protected>
      {/* Terms and privacy are readable signed out (sign-up) and during onboarding alike. */}
      <Stack.Screen name="legal/[doc]" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
