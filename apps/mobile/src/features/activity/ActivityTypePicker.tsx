import { activityTypeSchema, type ActivityType } from '@qabza/shared';
import * as Haptics from 'expo-haptics';
import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

export const activityTypeIcons: Record<ActivityType, SymbolViewProps['name']> = {
  walk: { ios: 'figure.walk', android: 'directions_walk' },
  run: { ios: 'figure.run', android: 'directions_run' },
  // Walking and running mixed: SF's mixed-cardio figure, Material's sprint.
  hybrid: { ios: 'figure.mixed.cardio', android: 'sprint' },
  cycle: { ios: 'bicycle', android: 'directions_bike' },
};

const optionBasisPt = 68;

interface ActivityTypePickerProps {
  value: ActivityType;
  onChange: (type: ActivityType) => void;
}

/** Large radio buttons, one per type: icon plus label, selection shown by fill and border, not colour alone. */
export function ActivityTypePicker({ value, onChange }: ActivityTypePickerProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const labels = t.activityTypes.label;
  // Four in a row; with large text two by two, so "Hybrid" is never cut off.
  const basis = useScaledBasis(optionBasisPt);
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t.activityTypes.pickerLabel}
      style={styles.row}
    >
      {activityTypeSchema.options.map((type) => {
        const selected = type === value;
        const tint = selected ? colors.onSecondary : colors.text;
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
            layoutStyle={[styles.flex, basis]}
            style={[styles.option, selected && styles.selected]}
          >
            <Icon name={activityTypeIcons[type]} size={28} tintColor={tint} />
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
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    flex: { flexGrow: 1 },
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
    // Marigold: a choice, not an action or something of yours (DESIGN.md §1). The darker edge keeps 3:1 on white.
    selected: { backgroundColor: colors.secondary, borderColor: colors.secondaryText },
  }),
);
