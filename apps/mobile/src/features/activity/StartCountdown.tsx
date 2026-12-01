import * as Haptics from 'expo-haptics';
import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { makeStyles, motion, spacing } from '@/theme';

import { recorderConfig } from './recorderConfig';

interface StartCountdownProps {
  onDone: () => void;
  onCancel: () => void;
}

/**
 * The optional "3, 2, 1" before recording (Record options). Each number pops in (a fade with reduced motion) and is
 * announced; one haptic when recording starts. Cancel is always there.
 */
export function StartCountdown({ onDone, onCancel }: StartCountdownProps) {
  const styles = useStyles();
  const t = useStrings();
  const reduced = useReducedMotion();
  const [left, setLeft] = useState<number>(recorderConfig.countdownS);

  const finish = useEffectEvent(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDone();
  });
  const announce = useEffectEvent((seconds: number) => {
    AccessibilityInfo.announceForAccessibility(t.record.countdownSpoken(String(seconds)));
  });

  useEffect(() => {
    if (left <= 0) {
      finish();
      return;
    }
    announce(left);
    const timer = setTimeout(() => {
      setLeft((n) => n - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [left]);

  const entering = reduced
    ? FadeIn.duration(motion.fast)
    : ZoomIn.springify().duration(motion.base).dampingRatio(0.7);

  return (
    <View style={styles.overlay}>
      <Animated.View key={left} entering={entering} accessible={false}>
        <AppText variant="display" style={styles.number} maxFontSizeMultiplier={1.4}>
          {String(Math.max(left, 1))}
        </AppText>
      </Animated.View>
      <View style={styles.cancel}>
        <Button label={t.common.cancel} variant="secondary" onPress={onCancel} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, type }) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xxl,
      backgroundColor: colors.overlay,
    },
    number: {
      color: colors.text,
      fontSize: type.display.fontSize * 3,
      lineHeight: type.display.lineHeight * 3,
    },
    cancel: { minWidth: 160 },
  }),
);
