import * as Haptics from 'expo-haptics';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useLongPressGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { makeStyles, motion, radius, spacing, touch } from '@/theme';

import { recorderConfig } from './recorderConfig';

interface HoldToFinishProps {
  onFinish: () => void;
  disabled?: boolean;
}

/**
 * Finish without accidental stops: the pill fills while held (holdToFinishMs), then buzzes and finishes at once,
 * without waiting for the finger to lift (owner, 2026-12-12). The hold is a gesture-handler long press, not a
 * Pressable: when it activates it cancels React Native's own touch, so the screen can swap under the finger. (A
 * Pressable removed under a finger never hears it lift, and the next tap, on Save, was swallowed.) The save screen
 * also ignores taps for `saveTapGuardMs`. Letting go early drains it. The fill is the progress itself, so reduced
 * motion keeps it (it's a width, not a scale or move). Screen readers get a plain "activate" action, since holding is
 * awkward there and their double-tap is already deliberate.
 */
export function HoldToFinish({ onFinish, disabled = false }: HoldToFinishProps) {
  const styles = useStyles();
  const t = useStrings();
  const progress = useSharedValue(0);

  const hold = useLongPressGesture({
    minDuration: recorderConfig.holdToFinishMs,
    maxDistance: holdSlopPt,
    enabled: !disabled,
    runOnJS: true,
    onBegin: () => {
      progress.set(
        withTiming(1, { duration: recorderConfig.holdToFinishMs, easing: Easing.linear }),
      );
    },
    onActivate: () => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      progress.set(0);
      onFinish();
    },
    onFinalize: () => {
      if (progress.get() > 0) progress.set(withTiming(0, { duration: motion.fast }));
    },
  });

  const fillStyle = useAnimatedStyle(() => ({ width: `${String(progress.get() * 100)}%` }));

  return (
    // Its own root: the long press works here without wrapping the whole app's touch handling.
    <GestureHandlerRootView style={styles.root}>
      <GestureDetector gesture={hold}>
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={t.record.holdToFinish}
          accessibilityHint={t.record.holdHint}
          accessibilityState={{ disabled }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'activate' && !disabled) onFinish();
          }}
          style={[styles.pill, disabled && styles.disabled]}
        >
          <Animated.View accessible={false} style={[styles.fill, fillStyle]} />
          <AppText variant="buttonLarge" style={styles.label}>
            {t.record.holdToFinish}
          </AppText>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

// How far the finger may slide before the hold gives up (Pressable's pressRetentionOffset was 24).
const holdSlopPt = 24;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    // Not the root view's default flex: 1, which collapses it where the buttons stack (large text).
    root: { alignSelf: 'stretch' },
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
