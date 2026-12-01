import { Stack } from 'expo-router';

import { AccountHeaderButton } from '@/features/auth/AccountHeaderButton';
import { stackScreenOptions } from '@/theme';

export default function ProfileLayout() {
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen
        name="index"
        options={{ title: 'Profile', headerRight: () => <AccountHeaderButton /> }}
      />
      <Stack.Screen name="activity/[id]" options={{ title: 'Activity' }} />
      <Stack.Screen name="account" options={{ title: 'Account' }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy and data' }} />
      <Stack.Screen name="privacy-zone" options={{ title: 'New privacy zone' }} />
    </Stack>
  );
}
