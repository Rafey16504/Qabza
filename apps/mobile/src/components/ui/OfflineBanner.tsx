import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useStrings } from '@/i18n';
import { useReach } from '@/lib/network';
import { makeStyles, motion, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

/**
 * One quiet line while the phone has no internet or Qabza's server doesn't answer: what still works, so nothing looks
 * broken. Shown inside TopBar, so every main screen has it; fades only (reduced motion reads the same) and is
 * announced politely.
 */
export function OfflineBanner() {
  const reach = useReach();
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  if (reach === 'online') return null;
  return (
    <Animated.View
      entering={FadeIn.duration(motion.fast)}
      exiting={FadeOut.duration(motion.press)}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      style={styles.banner}
    >
      <Icon
        name={
          reach === 'offline'
            ? { ios: 'wifi.slash', android: 'wifi_off' }
            : { ios: 'icloud.slash', android: 'cloud_off' }
        }
        size={18}
        tintColor={colors.text}
      />
      <AppText variant="label" style={styles.text}>
        {reach === 'offline' ? t.offline.banner : t.offline.serverBanner}
      </AppText>
    </Animated.View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      backgroundColor: colors.background,
    },
    text: { flex: 1 },
  }),
);
