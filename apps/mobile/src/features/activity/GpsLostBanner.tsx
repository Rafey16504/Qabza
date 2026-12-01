import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

/**
 * Honest status while recording: no fix for a while. Icon + words (not colour alone); dark text on lemon clears
 * 4.5:1 over any map. The haptic and screen-reader announcement come from ActivityProvider.
 */
export function GpsLostBanner() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.banner}>
      <SymbolView
        name={{ ios: 'location.slash.fill', android: 'location_disabled' }}
        size={24}
        tintColor={colors.onWarning}
      />
      <View style={styles.text}>
        <AppText variant="heading" style={styles.ink}>
          GPS lost
        </AppText>
        <AppText variant="label" style={styles.ink}>
          No location for a while. This stretch won&apos;t count until the signal comes back.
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
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
    },
    text: { flex: 1, gap: spacing.xxs },
    ink: { color: colors.onWarning },
  }),
);
