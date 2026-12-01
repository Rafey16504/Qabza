import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInLeft,
  FadeInRight,
  ReduceMotion,
  useReducedMotion,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { writePreference } from '@/lib/preferences';
import { makeStyles, motion, radius, spacing, touch, useTheme } from '@/theme';

import { nextStep, tourCards, tourSeenKey } from './tourCards';

/**
 * The game in six cards, one at a time with Back / Next and Skip on every card. Opens once by itself on the first
 * map visit and from Account → How Qabza works. Marked seen as soon as it shows, so it never nags.
 */
export function TourScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [forward, setForward] = useState(true);

  useEffect(() => {
    void writePreference(tourSeenKey, true);
  }, []);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const go = (delta: 1 | -1) => {
    const next = nextStep(step, delta);
    if (next === 'done') {
      close();
      return;
    }
    setForward(delta === 1);
    setStep(next);
  };

  const card = tourCards[step] ?? tourCards[0];
  if (!card) return null;
  const words = t.tour.cards[card.id];
  const last = step === tourCards.length - 1;
  // The next card comes in from the end edge (right in English, left in Urdu); Back reverses it.
  const fromRight = forward !== I18nManager.isRTL;
  const entering = reduced
    ? FadeIn.duration(motion.base).reduceMotion(ReduceMotion.Never)
    : (fromRight ? FadeInRight : FadeInLeft).duration(motion.base).reduceMotion(ReduceMotion.Never);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t.tour.skip}
          hitSlop={spacing.sm}
          onPress={close}
          style={styles.skip}
        >
          <AppText variant="labelStrong" style={styles.skipText}>
            {t.tour.skip}
          </AppText>
        </PressableScale>
      </View>

      <Animated.View key={card.id} entering={entering} style={styles.card}>
        <View accessible={false} style={styles.art}>
          <Icon name={card.icon} size={56} tintColor={colors.mine} />
        </View>
        <AppText variant="display" accessibilityRole="header" style={styles.center}>
          {words.title}
        </AppText>
        <AppText style={[styles.center, styles.body]}>{words.body}</AppText>
      </Animated.View>

      <View style={styles.footer}>
        <View
          accessible
          accessibilityLabel={t.tour.progress(step + 1, tourCards.length)}
          style={styles.dots}
        >
          {tourCards.map((c, i) => (
            <View key={c.id} style={[styles.dot, i === step && styles.dotActive]} />
          ))}
        </View>
        <View style={styles.buttons}>
          {step > 0 && (
            <View style={styles.flex}>
              <Button
                label={t.tour.back}
                variant="secondary"
                onPress={() => {
                  go(-1);
                }}
              />
            </View>
          )}
          <View style={styles.flex}>
            <Button
              label={last ? t.tour.start : t.tour.next}
              onPress={() => {
                go(1);
              }}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const artPt = 120;
const dotPt = 8;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.lg },
    skip: { minHeight: touch.min, justifyContent: 'center', paddingHorizontal: spacing.sm },
    skipText: { color: colors.accent },
    card: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
      paddingHorizontal: spacing.xl,
    },
    // A piece of the player's territory, as the map draws it: solid outline in their colour.
    art: {
      width: artPt,
      height: artPt,
      borderRadius: radius.xl,
      borderCurve: 'continuous',
      borderWidth: 3,
      borderColor: colors.mine,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    center: { textAlign: 'center' },
    body: { color: colors.textMuted },
    footer: { gap: spacing.xl, padding: spacing.xl },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
    dot: {
      width: dotPt,
      height: dotPt,
      borderRadius: dotPt / 2,
      backgroundColor: colors.borderStrong,
    },
    // The current card's dot is longer as well as coloured, so position never rests on colour alone.
    dotActive: { width: dotPt * 3, backgroundColor: colors.accent },
    buttons: { flexDirection: 'row', gap: spacing.md },
    flex: { flex: 1 },
  }),
);
