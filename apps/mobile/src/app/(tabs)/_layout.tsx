import { NativeTabs } from 'expo-router/native-tabs';

import { ActivityProvider } from '@/features/activity/ActivityProvider';
import { usePushSetup } from '@/features/notifications/usePushSetup';
import { useWorkoutAutoSync } from '@/features/sync/useWorkoutAutoSync';
import { useStrings } from '@/i18n';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  const t = useStrings();
  useWorkoutAutoSync();
  usePushSetup();
  // The recorder lives above the tabs so an unfinished activity is offered on launch, whichever tab opens.
  return (
    <ActivityProvider>
      <NativeTabs
        backgroundColor={colors.surface}
        tintColor={colors.accent}
        iconColor={{ default: colors.textMuted, selected: colors.accent }}
        labelStyle={{ default: { color: colors.textMuted }, selected: { color: colors.accent } }}
      >
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>{t.tabs.map}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="map" md="map" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="record">
          <NativeTabs.Trigger.Label>{t.tabs.record}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="record.circle" md="radio_button_checked" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="profile">
          <NativeTabs.Trigger.Label>{t.tabs.profile}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </ActivityProvider>
  );
}
