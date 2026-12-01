import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

/**
 * The chosen route before Start. Step 21 (planned routes) makes it pickable; until then it honestly says there is no
 * route to pick and the activity goes wherever the player does.
 */
export function RouteSlot() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  return (
    <View
      accessible
      accessibilityLabel={`${t.record.routeTitle}: ${t.record.routeNone}. ${t.record.routeNoneBody}`}
      style={styles.slot}
    >
      <Icon
        name={{ ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route' }}
        size={24}
        tintColor={colors.textMuted}
      />
      <View style={styles.text}>
        <AppText variant="overline">{t.record.routeTitle}</AppText>
        <AppText variant="bodyStrong">{t.record.routeNone}</AppText>
        <AppText variant="label">{t.record.routeNoneBody}</AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    slot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touch.regular,
      padding: spacing.md,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.surfaceRaised,
    },
    text: { flex: 1, gap: spacing.xxs },
  }),
);
