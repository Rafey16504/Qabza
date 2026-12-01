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
import { formatArea } from '@/lib/formatArea';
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
  const area = formatArea(claimedM2);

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
      accessibilityLabel={`Claimed ${area}. It's yours now.`}
      style={styles.row}
    >
      <Animated.View entering={live ? stamp : undefined} style={styles.tile}>
        <View style={styles.tileFill} />
      </Animated.View>
      <Animated.View entering={live ? rise : undefined} style={styles.text}>
        <AppText variant="metric" style={styles.area}>{`+${area}`}</AppText>
        <AppText variant="label">is yours now</AppText>
      </Animated.View>
    </View>
  );
}

const tilePt = 48;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
    // A piece of the player's territory as the map draws it: the mine colour, solid outline.
    tile: {
      width: tilePt,
      height: tilePt,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      borderWidth: territoryStyleFor(colors).mine.lineWidth + 1,
      borderColor: colors.mine,
      overflow: 'hidden',
    },
    tileFill: { flex: 1, backgroundColor: colors.mine, opacity: 0.4 },
    text: { flexShrink: 1 },
    area: { color: colors.mine },
  }),
);
