import type { SymbolViewProps } from 'expo-symbols';
import { ActivityIndicator, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { makeStyles, motion, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

interface StatusChipProps {
  label: string;
  /** A symbol before the words, or a spinner while something is being worked out. */
  icon?: SymbolViewProps['name'];
  busy?: boolean;
  /** 'secondary' (marigold) for news worth a glance; 'surface' for quiet state. */
  tone?: 'secondary' | 'surface';
}

/**
 * A glanceable status under a TopBar (pass it as `below`). Fades only (no movement), so it reads the same with
 * reduced motion; announced politely so a screen reader hears it without looking.
 */
export function StatusChip({ label, icon, busy = false, tone = 'surface' }: StatusChipProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const ink = tone === 'secondary' ? colors.onSecondary : colors.text;
  return (
    <Animated.View
      entering={FadeIn.duration(motion.fast)}
      exiting={FadeOut.duration(motion.press)}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      style={[styles.chip, tone === 'secondary' ? styles.secondary : styles.surface]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={ink} />
      ) : icon ? (
        <Icon name={icon} size={18} tintColor={ink} />
      ) : null}
      <AppText variant="labelStrong" style={[styles.text, { color: ink }]} numberOfLines={2}>
        {label}
      </AppText>
    </Animated.View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: spacing.sm,
      maxWidth: '90%',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.full,
      borderCurve: 'continuous',
      boxShadow: colors.shadow,
    },
    secondary: { backgroundColor: colors.secondary },
    surface: {
      backgroundColor: colors.surfaceRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    text: { flexShrink: 1 },
  }),
);
