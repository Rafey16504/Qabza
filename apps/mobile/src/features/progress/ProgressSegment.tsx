import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ProfileStats } from '@/features/history/ProfileStats';
import { useProfileStats } from '@/features/history/useProfileStats';
import { useTabBarInset } from '@/features/navigation/useTabBarInset';
import { SeasonCard } from '@/features/seasons/SeasonCard';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { ChallengeList } from './ChallengeList';
import { LevelHero } from './LevelHero';
import { PersonalBests } from './PersonalBests';
import { RivalList } from './RivalList';
import type { ProgressState } from './useProgress';

/**
 * Me → Progress: the level hero (picture, level, land, rivals, XP), then getting-started challenges, the season,
 * rivals and the player's history (totals and bests).
 */
export function ProgressSegment({ state }: { state: ProgressState }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const p = t.progress;
  const tabBarInset = useTabBarInset();
  const { stats, failed: statsFailed, refresh: refreshStats } = useProfileStats();
  const { progress, rivals, failed, refresh, avatarBusy, chooseAvatar } = state;

  const refreshAll = useCallback(() => {
    refresh();
    refreshStats();
  }, [refresh, refreshStats]);

  // Progress itself reloads on focus in ProfileScreen (the inbox count and picture need it on every segment).
  useFocusEffect(refreshStats);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: tabBarInset + spacing.xxl }}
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
      <LevelHero state={state} rivals={rivals} />
      <View style={styles.sections}>
        <LoadProblem
          failed={failed || statsFailed}
          message={t.profile.loadFailed}
          onRetry={refreshAll}
          showingSaved={progress !== null}
        />
        <ChallengeList progress={progress} onChooseAvatar={chooseAvatar} avatarBusy={avatarBusy} />
        <View style={styles.section}>
          <SectionHeader
            icon={{ ios: 'trophy', android: 'trophy' }}
            title={p.seasonTitle}
            intro={p.seasonIntro}
          />
          <SeasonCard />
        </View>
        <View style={styles.section}>
          <SectionHeader
            icon={{ ios: 'figure.fencing', android: 'swords' }}
            title={p.rivals}
            intro={p.rivalsIntro}
          />
          <RivalList rivals={rivals} />
        </View>
        <View style={styles.section}>
          <SectionHeader
            icon={{ ios: 'clock.arrow.circlepath', android: 'history' }}
            title={p.historyTitle}
            intro={p.historyIntro}
          />
          <ProfileStats stats={stats} />
          <AppText variant="overline">{p.bests}</AppText>
          <PersonalBests progress={progress} />
        </View>
        <AppText variant="caption">{p.howXp}</AppText>
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    sections: { gap: spacing.xxl, paddingTop: spacing.xl, paddingHorizontal: spacing.lg },
    section: { gap: spacing.md },
  }),
);
