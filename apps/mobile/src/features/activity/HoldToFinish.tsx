import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { makeStyles, motion, radius, spacing, touch } from '@/theme';

import { recorderConfig } from './recorderConfig';

interface HoldToFinishProps {
  onFinish: () => void;
  disabled?: boolean;
}

/**
 * Finish without accidental stops: the pill fills while held (holdToFinishMs), buzzes when full and finishes as the
 * finger lifts: finishing swaps the screen, and a button removed under a finger swallows the next tap (Save). Letting
 * go early drains it. The fill is the progress itself, so reduced motion keeps it (it's a width, not a scale or
 * move). Screen readers get a plain "activate" action, since holding is awkward there and their double-tap is
 * already deliberate.
 */
export function HoldToFinish({ onFinish, disabled = false }: HoldToFinishProps) {
  const styles = useStyles();
  const t = useStrings();
  const progress = useSharedValue(0);

  const heldRef = useRef(false);
  const fullRef = useRef(false);

  const finish = () => {
    fullRef.current = false;
    progress.set(0);
    onFinish();
  };
  const complete = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Lifted in the same instant it filled: nothing more to wait for.
    if (heldRef.current) fullRef.current = true;
    else finish();
  };

  const fillStyle = useAnimatedStyle(() => ({ width: `${String(progress.get() * 100)}%` }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.record.holdToFinish}
      accessibilityHint={t.record.holdHint}
      accessibilityState={{ disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'activate' && !disabled) onFinish();
      }}
      disabled={disabled}
      pressRetentionOffset={24}
      onPressIn={() => {
        heldRef.current = true;
        progress.set(
          withTiming(
            1,
            {
              duration: recorderConfig.holdToFinishMs * (1 - progress.get()),
              easing: Easing.linear,
            },
            (finished) => {
              if (finished === true) scheduleOnRN(complete);
            },
          ),
        );
      }}
      onPressOut={() => {
        heldRef.current = false;
        if (fullRef.current) finish();
        else if (progress.get() < 1) progress.set(withTiming(0, { duration: motion.fast }));
      }}
      style={[styles.pill, disabled && styles.disabled]}
    >
      <Animated.View accessible={false} style={[styles.fill, fillStyle]} />
      <AppText variant="buttonLarge" style={styles.label}>
        {t.record.holdToFinish}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    pill: {
      minHeight: touch.moving,
      borderRadius: radius.full,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    disabled: { opacity: 0.5 },
    // Out of flow and childless, so animating its width re-lays out nothing else. `start` keeps it RTL-correct.
    fill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      backgroundColor: colors.accent,
      opacity: 0.35,
    },
    label: { textAlign: 'center', color: colors.text },
  }),
);
