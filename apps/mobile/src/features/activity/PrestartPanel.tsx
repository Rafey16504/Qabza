import type { ActivityType } from '@qabza/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, radius, touch, spacing, useTheme } from '@/theme';

import { useActivity } from './activityContext';
import { ActivityTypePicker } from './ActivityTypePicker';
import { RouteSlot } from './RouteSlot';

interface PrestartPanelProps {
  /** Start goes through the screen, which may need to ask for permission (or count down) first. */
  onStart: (type: ActivityType) => void;
}

/** Before recording: activity type, the route slot, the options sheet, and one big Start. */
export function PrestartPanel({ onStart }: PrestartPanelProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const recorder = useActivity();
  const [type, setType] = useState<ActivityType>('walk');
  return (
    <View style={styles.panel}>
      <ActivityTypePicker value={type} onChange={setType} />
      <RouteSlot />
      <FormError message={recorder.error} />
      <View style={styles.row}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t.record.options}
          accessibilityHint={t.record.optionsHint}
          onPress={() => {
            router.push('/record-options');
          }}
          style={styles.options}
        >
          <Icon
            name={{ ios: 'slider.horizontal.3', android: 'tune' }}
            size={28}
            tintColor={colors.text}
          />
        </PressableScale>
        <View style={styles.flex}>
          <Button
            label={t.record.start}
            size="large"
            busy={recorder.busy}
            disabled={recorder.phase === 'loading'}
            onPress={() => {
              onStart(type);
            }}
          />
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    panel: { gap: spacing.lg },
    row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
    flex: { flex: 1 },
    options: {
      width: touch.moving,
      height: touch.moving,
      borderRadius: radius.full,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }),
);
