import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { useRemote } from '@/lib/useRemote';
import { makeStyles, spacing, useTheme } from '@/theme';

import { CompetitionRow } from './CompetitionRow';
import { fetchCompetitions } from './seasonsApi';

// Time left is measured when the list loads (pull to refresh updates it); it never ticks on screen.
const load = async () => ({
  competitions: await fetchCompetitions(supabase),
  loadedAt: new Date(),
});

const logLoadFailed = (error: unknown) => {
  logCode('Competitions fetch failed', error);
};

/** Profile → Competitions: the running season, then every city's weekly competition with time left. */
export function CompetitionsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const s = t.seasons;
  const { data, failed, refresh } = useRemote(load, logLoadFailed);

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
          onRefresh={refresh}
        />
      }
    >
      <AppText variant="caption">{s.competitionsIntro}</AppText>
      <LoadProblem failed={failed} message={s.loadFailed} onRetry={refresh} />
      {!data && !failed && (
        <ActivityIndicator color={colors.accent} accessibilityLabel={s.competitionsLoading} />
      )}
      {data?.competitions.map((competition) => (
        <CompetitionRow
          key={competition.placeId ?? competition.kind}
          competition={competition}
          now={data.loadedAt}
        />
      ))}
      <AppText variant="caption">{t.social.placesNote}</AppText>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.md, padding: spacing.lg, paddingBottom: spacing.xxl },
  }),
);
