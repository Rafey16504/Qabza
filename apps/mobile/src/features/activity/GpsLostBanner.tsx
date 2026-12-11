import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { ensureLocationServices } from '@/features/map/locationServices';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

interface GpsLostBannerProps {
  /** The reason is the phone's own Location switch: say so, with a button that turns it on. */
  servicesOff: boolean;
}

/**
 * Honest status while recording: no fix for a while. Icon + words (not colour alone); dark text on lemon clears
 * 4.5:1 over any map. The haptic and screen-reader announcement come from ActivityProvider.
 */
export function GpsLostBanner({ servicesOff }: GpsLostBannerProps) {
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
          {servicesOff ? t.record.servicesOffTitle : t.record.gpsLostTitle}
        </AppText>
        <AppText variant="label" style={styles.ink}>
          {servicesOff ? t.record.servicesOffBody : t.record.gpsLostBody}
        </AppText>
        {servicesOff && (
          <PressableScale
            accessibilityRole="button"
            onPress={() => void ensureLocationServices()}
            layoutStyle={styles.buttonArea}
            style={styles.button}
          >
            <AppText variant="button" style={styles.ink}>
              {t.record.turnOnLocation}
            </AppText>
          </PressableScale>
        )}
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
    button: {
      minHeight: touch.min,
      justifyContent: 'center',
      marginTop: spacing.xs,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.full,
      borderWidth: 1.5,
      borderColor: colors.onWarning,
    },
    buttonArea: { alignSelf: 'flex-start' },
    ink: { color: colors.onWarning },
  }),
);
