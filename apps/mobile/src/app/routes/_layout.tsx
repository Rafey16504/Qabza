import { Stack } from 'expo-router';

import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

export default function RoutesLayout() {
  const { stackScreenOptions } = useTheme();
  const t = useStrings();
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title: t.routes.title }} />
      <Stack.Screen name="draw" options={{ title: t.routes.drawTitle }} />
    </Stack>
  );
}
