import * as Haptics from 'expo-haptics';
import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Spoken instead of the label (e.g. with a count). */
  accessibilityLabel?: string;
  /** A small count shown after the label (hidden when 0). */
  badge?: number;
  /** A symbol before the label (decorative: the label carries the meaning). */
  icon?: SymbolViewProps['name'];
}

interface SegmentedControlProps<T extends string> {
  /** What the segments switch between, for screen readers. */
  label: string;
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 'track' (default) sits in a bordered track; 'bar' is bare, compact pills for a TopBar (three fit beside a button). */
  variant?: 'track' | 'bar';
}

/**
 * Tabs that switch a screen's content; the selected one is filled, not just recoloured. Each tab is as wide as its
 * label plus an equal share of the spare room; with large text the tabs wrap onto their own rows instead of
 * truncating ("Activi…" at 2× text, step 26b-1).
 */
export function SegmentedControl<T extends string>({
  label,
  segments,
  value,
  onChange,
  variant = 'track',
}: SegmentedControlProps<T>) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={variant === 'track' ? styles.track : styles.bare}
    >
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
            layoutStyle={styles.grow}
            style={[styles.segment, selected && styles.selected]}
          >
            {segment.icon ? (
              <Icon
                name={segment.icon}
                size={variant === 'bar' ? 16 : 18}
                tintColor={selected ? colors.onSecondary : colors.text}
              />
            ) : null}
            <AppText
              variant={variant === 'bar' ? 'labelStrong' : 'button'}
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
      flexWrap: 'wrap',
      gap: spacing.xs,
      padding: spacing.xs,
      // Concentric with the one-row pills inside; a full radius would cut into wrapped rows.
      borderRadius: touch.min / 2 + spacing.xs,
      borderCurve: 'continuous',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bare: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    grow: { flexGrow: 1 },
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
