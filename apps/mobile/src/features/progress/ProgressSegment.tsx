import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactElement } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { FormError } from '@/components/ui/FormError';
import { ProfileStats } from '@/features/history/ProfileStats';
import { useProfileStats } from '@/features/history/useProfileStats';
import { SeasonCard } from '@/features/seasons/SeasonCard';
import { SocialLinks } from '@/features/social/SocialLinks';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ChallengeList } from './ChallengeList';
import { LevelCard } from './LevelCard';
import { PersonalBests } from './PersonalBests';
import { RivalList } from './RivalList';
import type { ProgressState } from './useProgress';

interface ProgressSegmentProps {
  header: ReactElement;
  /** Loaded by the Profile screen, which also shows the picture in the header. */
  state: ProgressState;
}

/** Profile → Progress: level and XP, the season, totals, personal bests, getting-started challenges and rivals. */
export function ProgressSegment({ header, state }: ProgressSegmentProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const { stats, failed: statsFailed, refresh: refreshStats } = useProfileStats();
  const { progress, rivals, failed, refresh, avatarBusy, chooseAvatar } = state;

  const refreshAll = useCallback(() => {
    refresh();
    refreshStats();
  }, [refresh, refreshStats]);

  // Progress itself reloads on focus in ProfileScreen (the header's picture needs it on every segment).
  useFocusEffect(refreshStats);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={false}
          onRefresh={refreshAll}
        />
      }
    >
      {header}
      <FormError message={failed || statsFailed ? t.profile.loadFailed : null} />
      <LevelCard progress={progress} />
      <SeasonCard />
      <SocialLinks />
      <ProfileStats stats={stats} />
      <PersonalBests progress={progress} />
      <ChallengeList progress={progress} onChooseAvatar={chooseAvatar} avatarBusy={avatarBusy} />
      <RivalList rivals={rivals} />
      <AppText variant="caption">{t.progress.howXp}</AppText>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.xl, padding: spacing.lg, paddingBottom: spacing.xxl },
  }),
);
