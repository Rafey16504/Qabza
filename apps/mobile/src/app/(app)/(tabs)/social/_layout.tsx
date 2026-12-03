import { Stack } from 'expo-router';

import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

// Screens opened from another tab (summary, notifications, invite links) land with this stack's root under them, so
// they get a back button on both platforms.
export const unstable_settings = { anchor: 'index' };

export default function SocialLayout() {
  const { stackScreenOptions } = useTheme();
  const t = useStrings();
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerBackButtonDisplayMode: 'minimal' }}>
      {/* Social draws its own top bar (segments). */}
      <Stack.Screen name="index" options={{ title: t.tabs.social, headerShown: false }} />
      <Stack.Screen name="leaderboards" options={{ title: t.social.leaderboardsTitle }} />
      <Stack.Screen name="place/[id]" options={{ title: t.social.placeTitle }} />
      <Stack.Screen name="friends" options={{ title: t.social.friendsTitle }} />
    </Stack>
  );
}
