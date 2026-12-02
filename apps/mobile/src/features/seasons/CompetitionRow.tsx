import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { cardStyle } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { useLanguage, useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles, spacing, touch } from '@/theme';

import { competitionTitle, formatTimeLeft } from './seasonFormat';
import type { Competition } from './seasonsApi';

/** One season or city week: title, time left, leader, players and the player's own standing. Opens its board. */
export function CompetitionRow({ competition, now }: { competition: Competition; now: Date }) {
  const styles = useStyles();
  const t = useStrings();
  const { language } = useLanguage();
  const s = t.seasons;
  const title = competitionTitle(competition, t, language);
  const remaining = formatTimeLeft(competition.endsAt, now, s);
  const players = t.social.players(competition.players, groupThousands(competition.players));
  const leader =
    competition.leaderName !== null && competition.leaderAreaM2 !== null
      ? s.leader(competition.leaderName, formatArea(competition.leaderAreaM2, t.units))
      : s.noLeader;
  const standing =
    competition.myRank !== null && competition.myAreaM2 !== null
      ? s.yourRank(groupThousands(competition.myRank), formatArea(competition.myAreaM2, t.units))
      : s.notRanked;

  const open = () => {
    if (competition.kind === 'season') {
      router.push({ pathname: '/profile/leaderboards', params: { board: 'season' } });
    } else if (competition.placeId) {
      router.push({
        pathname: '/profile/place/[id]',
        params: {
          id: competition.placeId,
          name: competition.placeName?.[language] ?? '',
          board: 'week',
        },
      });
    }
  };

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={s.competitionRow(title, remaining, players, standing)}
      accessibilityHint={s.openBoard}
      onPress={open}
      style={[styles.row, competition.myRank !== null && styles.joined]}
    >
      <View style={styles.top}>
        <AppText variant="bodyStrong" style={styles.title} numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="labelStrong">{remaining}</AppText>
      </View>
      <AppText variant="label">{leader}</AppText>
      <View style={styles.top}>
        <AppText variant="caption">{players}</AppText>
        <AppText variant="caption" style={styles.standing}>
          {standing}
        </AppText>
      </View>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { ...cardStyle(colors), minHeight: touch.min, gap: spacing.xs },
    // An outline, not only colour, marks the competitions the player is in.
    joined: { borderColor: colors.accent, borderWidth: 1.5 },
    top: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      columnGap: spacing.md,
    },
    title: { flexShrink: 1 },
    standing: { flexShrink: 1 },
  }),
);
