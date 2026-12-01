import * as Haptics from 'expo-haptics';
import { StyleSheet, View } from 'react-native';

import { makeStyles, radius, spacing, touch } from '@/theme';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

interface ChipGroupProps<T extends string | number> {
  /** Visible label over the chips, also the group's accessibility label. */
  label: string;
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A single-choice row of chips (a radio group); selection shows in fill and edge, not colour alone. */
export function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: ChipGroupProps<T>) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <AppText variant="labelStrong">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <PressableScale
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => {
                if (!selected) void Haptics.selectionAsync();
                onChange(option.value);
              }}
              style={[styles.option, selected && styles.selected]}
            >
              <AppText variant="button" style={selected && styles.selectedText}>
                {option.label}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    group: { gap: spacing.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    option: {
      minHeight: touch.min,
      minWidth: 64,
      paddingHorizontal: spacing.md,
      borderWidth: 1.5,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Marigold: a choice, not an action or something of yours (DESIGN.md §1). The darker edge keeps 3:1 on white.
    selected: { borderColor: colors.secondaryText, backgroundColor: colors.secondary },
    selectedText: { color: colors.onSecondary },
  }),
);
