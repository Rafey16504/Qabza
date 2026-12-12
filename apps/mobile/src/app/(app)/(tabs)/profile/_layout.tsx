import { Stack } from 'expo-router';

import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

// Screens opened from another tab (summary, notifications, invite links) land with this stack's root under them, so
// they get a back button on both platforms.
export const unstable_settings = { anchor: 'index' };

export default function ProfileLayout() {
  const { stackScreenOptions } = useTheme();
  const t = useStrings();
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerBackButtonDisplayMode: 'minimal' }}>
      {/* Me draws its own top bar (picture, segments, account). */}
      <Stack.Screen name="index" options={{ title: t.tabs.me, headerShown: false }} />
      <Stack.Screen name="activity/[id]" options={{ title: t.profile.activityTitle }} />
      <Stack.Screen name="account" options={{ title: t.account.title }} />
      <Stack.Screen name="app-version" options={{ title: t.appVersion.title }} />
      <Stack.Screen name="privacy" options={{ title: t.privacy.screenTitle }} />
      <Stack.Screen name="privacy-zone" options={{ title: t.privacy.newZoneTitle }} />
      <Stack.Screen name="battery" options={{ title: t.battery.title }} />
      <Stack.Screen name="watch-sync" options={{ title: t.sync.title }} />
      <Stack.Screen name="competitions" options={{ title: t.seasons.competitionsTitle }} />
      <Stack.Screen name="badges" options={{ title: t.seasons.badgesTitle }} />
    </Stack>
  );
}
