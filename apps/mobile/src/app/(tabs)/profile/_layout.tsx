import { Stack } from 'expo-router';

import { AccountHeaderButton } from '@/features/auth/AccountHeaderButton';
import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

export default function ProfileLayout() {
  const { stackScreenOptions } = useTheme();
  const t = useStrings();
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen
        name="index"
        options={{ title: t.profile.title, headerRight: () => <AccountHeaderButton /> }}
      />
      <Stack.Screen name="activity/[id]" options={{ title: t.profile.activityTitle }} />
      <Stack.Screen name="account" options={{ title: t.account.title }} />
      <Stack.Screen name="privacy" options={{ title: t.privacy.screenTitle }} />
      <Stack.Screen name="privacy-zone" options={{ title: t.privacy.newZoneTitle }} />
      <Stack.Screen name="battery" options={{ title: t.battery.title }} />
      <Stack.Screen name="watch-sync" options={{ title: t.sync.title }} />
      <Stack.Screen name="leaderboards" options={{ title: t.social.leaderboardsTitle }} />
      <Stack.Screen name="place/[id]" options={{ title: t.social.placeTitle }} />
      <Stack.Screen name="friends" options={{ title: t.social.friendsTitle }} />
      <Stack.Screen name="competitions" options={{ title: t.seasons.competitionsTitle }} />
      <Stack.Screen name="badges" options={{ title: t.seasons.badgesTitle }} />
    </Stack>
  );
}
