import type { SymbolViewProps } from 'expo-symbols';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

import { challengeIds, type ChallengeId, type Progress } from './progressApi';

interface ChallengeListProps {
  progress: Progress | null;
  onChooseAvatar: () => void;
  avatarBusy: boolean;
}

const challengeIcons: Record<ChallengeId, SymbolViewProps['name']> = {
  firstLoop: { ios: 'lasso', android: 'gesture' },
  privacyZone: { ios: 'house.circle', android: 'home' },
  profilePicture: { ios: 'camera', android: 'photo_camera' },
  plannedRoute: { ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route' },
};

const cardWidthPt = 220;

/** One-off onboarding tasks as a row of cards, each with the action that completes it; to-do ones come first. */
export function ChallengeList({ progress, onChooseAvatar, avatarBusy }: ChallengeListProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const p = t.progress;
  const router = useRouter();

  const actions: Record<ChallengeId, () => void> = {
    firstLoop: () => {
      router.navigate('/record');
    },
    privacyZone: () => {
      router.push('/profile/privacy-zone');
    },
    profilePicture: onChooseAvatar,
    plannedRoute: () => {
      router.push('/routes');
    },
  };

  if (!progress) return null;
  const ordered = [...challengeIds].sort(
    (a, b) => Number(progress.challenges[a]) - Number(progress.challenges[b]),
  );

  return (
    <View style={styles.section}>
      <SectionHeader
        icon={{ ios: 'flag.checkered', android: 'flag' }}
        title={p.challenges}
        intro={p.challengesIntro}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.row}
      >
        {ordered.map((id) => {
          const done = progress.challenges[id];
          return (
            <View key={id} style={[styles.card, done && styles.cardDone]}>
              <View
                style={styles.text}
                accessible
                accessibilityLabel={p.challengeRow(p.challengeTitles[id], done ? p.done : p.toDo)}
              >
                <View style={[styles.badge, done && styles.badgeDone]}>
                  <Icon
                    name={done ? { ios: 'checkmark', android: 'check' } : challengeIcons[id]}
                    size={28}
                    tintColor={done ? colors.onAccent : colors.text}
                  />
                </View>
                <AppText variant="bodyStrong" style={styles.center}>
                  {p.challengeTitles[id]}
                </AppText>
                <AppText variant="caption" style={styles.center}>
                  {done ? p.done : p.challengeHints[id]}
                </AppText>
              </View>
              {done ? null : (
                <Button
                  label={p.challengeActions[id]}
                  variant="secondary"
                  busy={id === 'profilePicture' && avatarBusy}
                  onPress={actions[id]}
                />
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const badgePt = 64;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    section: { gap: spacing.md },
    // The cards run to the screen's edges (the Progress sections are padded by spacing.lg), so the next one peeks in.
    bleed: { marginHorizontal: -spacing.lg },
    row: { gap: spacing.md, paddingHorizontal: spacing.lg },
    card: {
      width: cardWidthPt,
      justifyContent: 'space-between',
      gap: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardDone: { backgroundColor: colors.background },
    text: { alignItems: 'center', gap: spacing.sm },
    badge: {
      width: badgePt,
      height: badgePt,
      borderRadius: badgePt / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.border,
    },
    badgeDone: { backgroundColor: colors.accent, borderColor: colors.accent },
    center: { textAlign: 'center' },
  }),
);
