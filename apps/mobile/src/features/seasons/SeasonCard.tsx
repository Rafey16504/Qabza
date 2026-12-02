import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { useRemote } from '@/lib/useRemote';
import { makeStyles, spacing } from '@/theme';

import { formatTimeLeft, seasonName } from './seasonFormat';
import { fetchCompetitions } from './seasonsApi';

const loadSeason = async () => {
  const season = (await fetchCompetitions(supabase)).find((c) => c.kind === 'season');
  // Time left is measured at load (every focus); it never ticks on screen.
  return season ? { season, loadedAt: new Date() } : null;
};

const logLoadFailed = (error: unknown) => {
  logCode('Season fetch failed', error);
};

/** Progress → this month's season (time left, the player's rank) and the ways into boards, competitions and badges. */
export function SeasonCard() {
  const styles = useStyles();
  const t = useStrings();
  const s = t.seasons;
  const { data } = useRemote(loadSeason, logLoadFailed);
  const season = data?.season;

  return (
    <Card style={styles.card}>
      <AppText variant="overline">{s.season}</AppText>
      {season ? (
        <>
          <View style={styles.top}>
            <AppText variant="heading" accessibilityRole="header" style={styles.name}>
              {seasonName(season.startsAt, s)}
            </AppText>
            <AppText variant="labelStrong">
              {formatTimeLeft(season.endsAt, data.loadedAt, s)}
            </AppText>
          </View>
          <AppText variant="bodyStrong">
            {season.myRank !== null && season.myAreaM2 !== null
              ? s.yourRank(groupThousands(season.myRank), formatArea(season.myAreaM2, t.units))
              : s.notRanked}
          </AppText>
        </>
      ) : null}
      <AppText variant="caption">{s.seasonHint}</AppText>
      <View style={styles.links}>
        <Button
          label={s.seasonBoard}
          variant="secondary"
          onPress={() => {
            router.push({ pathname: '/profile/leaderboards', params: { board: 'season' } });
          }}
        />
        <Button
          label={s.competitionsButton}
          variant="secondary"
          onPress={() => {
            router.push('/profile/competitions');
          }}
        />
        <Button
          label={s.badgesButton}
          variant="secondary"
          onPress={() => {
            router.push('/profile/badges');
          }}
        />
      </View>
    </Card>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    card: { gap: spacing.sm },
    top: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      columnGap: spacing.md,
    },
    name: { flexShrink: 1 },
    links: { gap: spacing.md, marginTop: spacing.sm },
  }),
);
