import { activityTypeSchema, type ActivityType } from '@qabza/shared';
import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

const labels: Record<ActivityType, string> = { walk: 'Walk', run: 'Run', cycle: 'Cycle' };
const icons: Record<ActivityType, SymbolViewProps['name']> = {
  walk: { ios: 'figure.walk', android: 'directions_walk' },
  run: { ios: 'figure.run', android: 'directions_run' },
  cycle: { ios: 'bicycle', android: 'directions_bike' },
};

interface ActivityTypePickerProps {
  value: ActivityType;
  onChange: (type: ActivityType) => void;
}

/** Three large radio buttons: icon plus label, selection shown by fill and border, not colour alone. */
export function ActivityTypePicker({ value, onChange }: ActivityTypePickerProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Activity type" style={styles.row}>
      {activityTypeSchema.options.map((type) => {
        const selected = type === value;
        const tint = selected ? colors.onAccent : colors.text;
        return (
          <PressableScale
            key={type}
            accessibilityRole="radio"
            accessibilityLabel={labels[type]}
            accessibilityState={{ checked: selected }}
            onPress={() => {
              if (!selected) void Haptics.selectionAsync();
              onChange(type);
            }}
            layoutStyle={styles.flex}
            style={[styles.option, selected && styles.selected]}
          >
            <SymbolView name={icons[type]} size={28} tintColor={tint} />
            <AppText variant="button" style={{ color: tint }} numberOfLines={1}>
              {labels[type]}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: spacing.sm },
    flex: { flex: 1 },
    option: {
      minHeight: touch.moving,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.sm,
    },
    selected: { backgroundColor: colors.accent, borderColor: colors.accent },
  }),
);
