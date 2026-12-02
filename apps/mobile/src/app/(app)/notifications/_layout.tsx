import { Stack } from 'expo-router';

import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

export default function NotificationsLayout() {
  const { stackScreenOptions } = useTheme();
  const t = useStrings();
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title: t.notifications.title }} />
      <Stack.Screen name="settings" options={{ title: t.notifications.title }} />
    </Stack>
  );
}
