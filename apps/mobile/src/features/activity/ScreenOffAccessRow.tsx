import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { allowAlwaysLabel, openScreenOffSettings } from './screenOffAccess';
import { useBackgroundAccess } from './useBackgroundAccess';

/** Screen-off recording's state with the way to change it (Recording options and Account → screen-off guide). */
export function ScreenOffAccessRow() {
  const t = useStrings();
  const access = useBackgroundAccess();
  if (access.background === 'checking') return null;
  const on = access.background === 'granted';
  return (
    <View style={styles.row}>
      <AppText variant="bodyStrong">{t.recordOptions.screenOff}</AppText>
      <AppText variant="label" accessibilityLiveRegion="polite">
        {on
          ? t.recordOptions.screenOffOn
          : t.recordOptions.screenOffOff(allowAlwaysLabel(t.record))}
      </AppText>
      {!on && (
        <Button
          label={t.recordOptions.screenOffAction}
          variant="secondary"
          onPress={() => {
            void openScreenOffSettings(access.background).finally(access.refresh);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ row: { gap: spacing.sm } });
