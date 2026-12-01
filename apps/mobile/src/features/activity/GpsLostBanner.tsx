import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

/**
 * Honest status while recording: no fix for a while. Icon + words (not colour alone); dark text on lemon clears
 * 4.5:1 over any map. The haptic and screen-reader announcement come from ActivityProvider.
 */
export function GpsLostBanner() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.banner}>
      <Icon
        name={{ ios: 'location.slash.fill', android: 'location_disabled' }}
        size={24}
        tintColor={colors.onWarning}
      />
      <View style={styles.text}>
        <AppText variant="heading" style={styles.ink}>
          {t.record.gpsLostTitle}
        </AppText>
        <AppText variant="label" style={styles.ink}>
          {t.record.gpsLostBody}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: colors.warning,
      boxShadow: colors.shadow,
    },
    text: { flex: 1, gap: spacing.xxs },
    ink: { color: colors.onWarning },
  }),
);
