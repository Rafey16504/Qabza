import { privacyZoneRadiiM } from '@qabza/shared';
import * as Haptics from 'expo-haptics';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { makeStyles, radius, spacing, touch } from '@/theme';

import { formatZoneRadius } from './zoneFormat';

interface RadiusPickerProps {
  value: number;
  onChange: (radiusM: number) => void;
}

/** The zone sizes the app offers, as a radio group. */
export function RadiusPicker({ value, onChange }: RadiusPickerProps) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <AppText variant="labelStrong">Size (radius)</AppText>
      <View accessibilityRole="radiogroup" style={styles.row}>
        {privacyZoneRadiiM.map((radiusM) => {
          const selected = radiusM === value;
          return (
            <PressableScale
              key={radiusM}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) void Haptics.selectionAsync();
                onChange(radiusM);
              }}
              style={[styles.option, selected && styles.selected]}
            >
              <AppText variant="button" style={selected && styles.selectedText}>
                {formatZoneRadius(radiusM)}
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
