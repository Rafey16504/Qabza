import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useStrings } from '@/i18n';
import { makeStyles, motion, radius, spacing, useTheme } from '@/theme';

/**
 * Glanceable nudge while recording without moving: a marigold chip over the map. Fades only (no movement), so it
 * reads the same with reduced motion; announced politely so a screen reader hears it without the screen.
 */
export function StartMovingChip() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  return (
    <Animated.View
      entering={FadeIn.duration(motion.fast)}
      exiting={FadeOut.duration(motion.press)}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      style={styles.chip}
    >
      <Icon
        name={{ ios: 'figure.walk.motion', android: 'directions_walk' }}
        size={20}
        tintColor={colors.onSecondary}
      />
      <AppText variant="labelStrong" style={styles.text} numberOfLines={1}>
        {t.record.startMoving}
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
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.full,
      backgroundColor: colors.secondary,
      boxShadow: colors.shadow,
    },
    text: { color: colors.onSecondary, flexShrink: 1 },
  }),
);
