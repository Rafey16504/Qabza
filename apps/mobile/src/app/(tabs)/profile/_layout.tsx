import { Stack } from 'expo-router';

import { AccountHeaderButton } from '@/features/auth/AccountHeaderButton';

export default function ProfileLayout() {
  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen
        name="index"
        options={{ title: 'Profile', headerRight: () => <AccountHeaderButton /> }}
      />
      <Stack.Screen name="activity/[id]" options={{ title: 'Activity' }} />
      <Stack.Screen name="account" options={{ title: 'Account' }} />
    </Stack>
  );
}
