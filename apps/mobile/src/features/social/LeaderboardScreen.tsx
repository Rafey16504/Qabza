import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { useTabBarInset } from '@/features/navigation/useTabBarInset';
import { makeStyles, spacing, useTheme } from '@/theme';

import {
  fetchLeaderboard,
  fetchPlaces,
  boards,
  type Board,
  type LeaderboardEntry,
  type Place,
} from './leaderboardApi';
import { LeaderboardList } from './LeaderboardList';
import { PlaceList } from './PlaceList';
import { useRemote } from '@/lib/useRemote';

type Show = 'all' | 'friends' | 'places';

type BoardData =
  { kind: 'players'; entries: LeaderboardEntry[] } | { kind: 'places'; places: Place[] };

const shows: readonly Show[] = ['all', 'friends', 'places'];

const logLoadFailed = (error: unknown) => {
  logCode('Leaderboard fetch failed', error);
};

/** Social → Boards: this week / this season / all time, for everyone, friends, or by place. */
export function LeaderboardScreen({ initialBoard = 'week' }: { initialBoard?: Board }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const tabBarInset = useTabBarInset();
  const t = useStrings();
  const s = t.social;
  const [board, setBoard] = useState<Board>(initialBoard);
  const [show, setShow] = useState<Show>('all');

  const load = useCallback(async (): Promise<BoardData> => {
    if (show === 'places') return { kind: 'places', places: await fetchPlaces(supabase, board) };
    return { kind: 'players', entries: await fetchLeaderboard(supabase, board, show) };
  }, [board, show]);
  const { data, failed, refresh } = useRemote(load, logLoadFailed);

  const emptyText =
    show === 'friends'
      ? s.emptyFriends
      : { week: s.emptyWeek, season: s.emptySeason, held: s.emptyHeld }[board];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.xl }]}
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
      <SegmentedControl
        label={s.boardLabel}
        segments={boards.map((value) => ({ value, label: s.boards[value] }))}
        value={board}
        onChange={setBoard}
      />
      <AppText variant="caption">{s.boardHints[board]}</AppText>
      <ChipGroup
        label={s.showLabel}
        options={shows.map((value) => ({ value, label: s.scopes[value] }))}
        value={show}
        onChange={setShow}
      />
      <LoadProblem failed={failed} message={s.loadFailed} onRetry={refresh} />
      {data?.kind === 'places' ? <PlaceList places={data.places} board={board} /> : null}
      {data?.kind === 'players' ? (
        <LeaderboardList entries={data.entries} emptyText={emptyText} />
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.lg, padding: spacing.lg, paddingBottom: spacing.xxl },
  }),
);
