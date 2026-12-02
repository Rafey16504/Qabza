import { Stack } from 'expo-router/stack';

import { ActivityProvider } from '@/features/activity/ActivityProvider';
import { useTheme } from '@/theme';

// Signed in. The recorder lives here, above the tabs and the full-screen recorder, so an unfinished activity is
// offered on launch whichever screen opens, and recording carries on while the player looks at the map or Me.
export default function SignedInLayout() {
  const { colors } = useTheme();
  return (
    <ActivityProvider>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="record" options={{ animation: 'slide_from_bottom' }} />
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
      </Stack>
    </ActivityProvider>
  );
}
