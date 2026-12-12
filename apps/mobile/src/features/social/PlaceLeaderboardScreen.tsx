import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { makeStyles, spacing, useTheme } from '@/theme';

import { boards, fetchLeaderboard, type Board } from './leaderboardApi';
import { LeaderboardList } from './LeaderboardList';
import { useRemote } from '@/lib/useRemote';

interface PlaceLeaderboardScreenProps {
  placeId: string;
  name: string;
  initialBoard: Board;
}

const logLoadFailed = (error: unknown) => {
  logCode('Place leaderboard fetch failed', error);
};

/** Leaderboards → a place: everyone's land inside it, this week, this season or all time. */
export function PlaceLeaderboardScreen({
  placeId,
  name,
  initialBoard,
}: PlaceLeaderboardScreenProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const s = t.social;
  const [board, setBoard] = useState<Board>(initialBoard);

  const load = useCallback(
    () => fetchLeaderboard(supabase, board, 'all', placeId),
    [board, placeId],
  );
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
      <AppText variant="title" accessibilityRole="header">
        {name}
      </AppText>
      <SegmentedControl
        label={s.boardLabel}
        segments={boards.map((value) => ({ value, label: s.boards[value] }))}
        value={board}
        onChange={setBoard}
      />
      <AppText variant="caption">{s.boardHints[board]}</AppText>
      <LoadProblem failed={failed} message={s.loadFailed} onRetry={refresh} />
      <LeaderboardList
        entries={data}
        emptyText={{ week: s.emptyWeek, season: s.emptySeason, held: s.emptyHeld }[board]}
      />
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.lg, padding: spacing.lg, paddingBottom: spacing.xxl },
  }),
);
