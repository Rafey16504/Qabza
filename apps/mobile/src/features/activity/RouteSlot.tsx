import { router } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { formatTotalDistance } from '@/features/history/historyFormat';
import { followRoute, useFollowedRoute } from '@/features/routes/followedRoute';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

const stackFromFontScale = 1.3;

/**
 * The route before Start: the one being followed (drawn under the live trail, its turns spoken) or a free route. Tapping
 * it opens the player's routes to pick or change one.
 */
export function RouteSlot() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const followed = useFollowedRoute();
  // Large text: icon, words and action stack, or the words break mid-word in a sliver beside "Pick a route".
  const stacked = useWindowDimensions().fontScale >= stackFromFontScale;
  const distance = followed ? formatTotalDistance(followed.distanceM, t.units) : null;

  return (
    <View style={styles.slot}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={
          followed && distance
            ? `${t.record.routeTitle}: ${t.record.routeFollowing(followed.name, distance)}. ${t.record.routeChange}`
            : `${t.record.routeTitle}: ${t.record.routeNone}. ${t.record.routePick}`
        }
        accessibilityHint={t.record.routePickHint}
        onPress={() => {
          router.push('/routes');
        }}
        style={[styles.row, stacked && styles.stacked]}
      >
        <Icon
          name={{ ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route' }}
          size={24}
          tintColor={followed ? colors.text : colors.textMuted}
        />
        <View style={!stacked && styles.text}>
          <AppText variant="overline">{t.record.routeTitle}</AppText>
          <AppText variant="bodyStrong">{followed ? followed.name : t.record.routeNone}</AppText>
          <AppText variant="label">{distance ?? t.record.routeNoneBody}</AppText>
        </View>
        <AppText variant="button">{followed ? t.record.routeChange : t.record.routePick}</AppText>
      </PressableScale>
      {followed && (
        <View style={styles.start}>
          <Button
            label={t.record.routeStop}
            variant="secondary"
            onPress={() => {
              followRoute(null);
            }}
          />
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    slot: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.surfaceRaised,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch.regular },
    stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: spacing.sm },
    text: { flex: 1, gap: spacing.xxs },
    start: { flexDirection: 'row' },
  }),
);
