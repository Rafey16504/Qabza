import { NativeTabs } from 'expo-router/native-tabs';
import { Tabs } from 'expo-router/tabs';

import { FloatingTabBar } from '@/features/navigation/FloatingTabBar';
import { tabItems, tabNames } from '@/features/navigation/tabItems';
import { usePushSetup } from '@/features/notifications/usePushSetup';
import { useWorkoutAutoSync } from '@/features/sync/useWorkoutAutoSync';
import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

// Capture (the map) opens first; Me and Social sit either side of it, and Back from them returns to it.
export const unstable_settings = { anchor: 'index' };

/**
 * Me · Capture · Social. iOS uses the system tab bar (it floats as Liquid Glass on iOS 26 and keeps up with new OS
 * designs by itself). Android's system bar can't float, so Android draws its own pill (FloatingTabBar).
 */
export default function TabsLayout() {
  useWorkoutAutoSync();
  usePushSetup();
  return process.env.EXPO_OS === 'ios' ? <IosTabs /> : <FloatingTabs />;
}

function IosTabs() {
  const { colors } = useTheme();
  const t = useStrings();
  return (
    <NativeTabs
      minimizeBehavior="onScrollDown"
      tintColor={colors.accent}
      iconColor={{ default: colors.textMuted, selected: colors.accent }}
      labelStyle={{ default: { color: colors.textMuted }, selected: { color: colors.accent } }}
    >
      {tabNames.map((name) => (
        <NativeTabs.Trigger key={name} name={name}>
          <NativeTabs.Trigger.Label>{tabItems[name].label(t)}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: tabItems[name].sf, selected: tabItems[name].sfSelected }}
          />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function FloatingTabs() {
  const { colors } = useTheme();
  return (
    <Tabs
      backBehavior="initialRoute"
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      {tabNames.map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
