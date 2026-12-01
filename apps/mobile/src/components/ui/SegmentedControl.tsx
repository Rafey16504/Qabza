import * as Haptics from 'expo-haptics';
import { StyleSheet, View } from 'react-native';

import { makeStyles, radius, spacing, touch } from '@/theme';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Spoken instead of the label (e.g. with a count). */
  accessibilityLabel?: string;
  /** A small count shown after the label (hidden when 0). */
  badge?: number;
}

interface SegmentedControlProps<T extends string> {
  /** What the segments switch between, for screen readers. */
  label: string;
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Equal-width tabs that switch a screen's content; the selected one is filled, not just recoloured. */
export function SegmentedControl<T extends string>({
  label,
  segments,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const styles = useStyles();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.track}>
      {segments.map((segment) => {
        const selected = segment.value === value;
        return (
          <PressableScale
            key={segment.value}
            accessibilityRole="tab"
            accessibilityLabel={segment.accessibilityLabel ?? segment.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              void Haptics.selectionAsync();
              onChange(segment.value);
            }}
            layoutStyle={styles.flex}
            style={[styles.segment, selected && styles.selected]}
          >
            <AppText
              variant="button"
              numberOfLines={1}
              style={selected ? styles.selectedText : undefined}
            >
              {segment.label}
            </AppText>
            {segment.badge ? (
              <View style={[styles.badge, selected && styles.badgeSelected]}>
                <AppText
                  variant="label"
                  style={selected ? styles.badgeSelectedText : styles.badgeText}
                >
                  {String(segment.badge)}
                </AppText>
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      gap: spacing.xs,
      padding: spacing.xs,
      borderRadius: radius.full,
      borderCurve: 'continuous',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    flex: { flex: 1 },
    segment: {
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.full,
      borderCurve: 'continuous',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    // Marigold like other choices (DESIGN.md §1); the darker edge keeps 3:1 on the light surface.
    selected: { backgroundColor: colors.secondary, borderColor: colors.secondaryText },
    selectedText: { color: colors.onSecondary },
    badge: {
      minWidth: spacing.xl,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.full,
      alignItems: 'center',
      backgroundColor: colors.accent,
    },
    badgeSelected: { backgroundColor: colors.onSecondary },
    badgeText: { color: colors.onAccent },
    badgeSelectedText: { color: colors.secondary },
  }),
);
