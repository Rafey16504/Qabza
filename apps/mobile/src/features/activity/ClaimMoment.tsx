import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ReduceMotion,
  ZoomIn,
  useReducedMotion,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { territoryStyleFor } from '@/features/map/territoryStyle';
import { useStrings } from '@/i18n';
import { formatArea, formatAreaParts } from '@/lib/formatArea';
import { makeStyles, motion, radius, spacing } from '@/theme';

interface ClaimMomentProps {
  /** Area that became the player's: new ground plus ground taken from others. */
  claimedM2: number;
  /** The result arrived while the player watched: stamp it in with motion and a haptic. */
  live: boolean;
}

const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const stampMs = motion.claim * 0.55;

/**
 * The capture "claim": the player's territory tile stamps down and the area they now hold rises in, with one
 * success haptic as it lands. Reduced motion keeps a short fade and the haptic, and drops the scale and rise.
 */
export function ClaimMoment({ claimedM2, live }: ClaimMomentProps) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const t = useStrings();
  const area = formatAreaParts(claimedM2, t.units);

  useEffect(() => {
    if (live) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [live]);

  const fade = FadeIn.duration(motion.base).reduceMotion(ReduceMotion.Never);
  const stamp = reduced
    ? fade
    : ZoomIn.springify().duration(stampMs).dampingRatio(0.6).reduceMotion(ReduceMotion.Never);
  const rise = reduced
    ? fade
    : FadeInDown.delay(stampMs * 0.4)
        .duration(motion.base * 1.6)
        .easing(easeOut)
        .reduceMotion(ReduceMotion.Never);

  return (
    <View
      accessible
      accessibilityRole="summary"
      accessibilityLabel={t.summary.claimedSpoken(formatArea(claimedM2, t.units))}
      style={styles.column}
    >
      <Animated.View entering={live ? stamp : undefined} style={styles.tile}>
        <View style={styles.tileFill} />
      </Animated.View>
      <Animated.View entering={live ? rise : undefined} style={styles.text}>
        <AppText variant="overline">{t.summary.claimed}</AppText>
        <View style={styles.areaRow}>
          {/* The biggest number on the summary; one line, like the live distance (DESIGN.md §4). */}
          <AppText
            variant="metricLarge"
            style={styles.area}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={areaMaxScale}
          >
            {`+${area.value}`}
          </AppText>
          <AppText variant="heading" style={styles.unit} maxFontSizeMultiplier={areaMaxScale}>
            {area.unit}
          </AppText>
        </View>
        <AppText variant="label">{t.summary.yoursNow}</AppText>
      </Animated.View>
    </View>
  );
}

const tilePt = 48;
// Past 1.4x large-text scaling the number would push Done off small screens.
const areaMaxScale = 1.4;

const useStyles = makeStyles(({ colors }) => {
  const mine = territoryStyleFor(colors).mine;
  return StyleSheet.create({
    column: { alignItems: 'center', gap: spacing.sm },
    // A piece of the player's territory as the map draws it: the mine colour, solid outline, the map's fill.
    tile: {
      width: tilePt,
      height: tilePt,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      borderWidth: mine.lineWidth + 1,
      borderColor: colors.mine,
      overflow: 'hidden',
    },
    tileFill: { flex: 1, backgroundColor: colors.mine, opacity: mine.fillOpacity },
    text: { alignItems: 'center', alignSelf: 'stretch' },
    areaRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    area: { color: colors.mine, flexShrink: 1 },
    unit: { color: colors.mine, textTransform: 'none' },
  });
});
