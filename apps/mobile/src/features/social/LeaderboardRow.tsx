import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles, radius, spacing, touch } from '@/theme';

import type { LeaderboardEntry } from './leaderboardApi';
import { PlayerAvatar } from './PlayerAvatar';

/** One player on a board: rank, picture, name and area. The player's own row is outlined and says "You". */
export function LeaderboardRow({
  entry,
  uri,
}: {
  entry: LeaderboardEntry;
  uri: string | undefined;
}) {
  const styles = useStyles();
  const t = useStrings();
  const s = t.social;
  const rank = groupThousands(entry.rank);
  const area = formatArea(entry.areaM2, t.units);

  return (
    <View
      style={[styles.row, entry.isMe && styles.me]}
      accessible
      accessibilityLabel={
        entry.isMe ? s.entryRowMe(rank, area) : s.entryRow(rank, entry.displayName, area)
      }
    >
      <AppText variant="labelStrong" style={styles.rank}>
        {s.rankValue(rank)}
      </AppText>
      <PlayerAvatar uri={uri} displayName={entry.displayName} highlighted={entry.isMe} />
      <View style={styles.name}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {entry.displayName}
        </AppText>
        {entry.isMe ? <AppText variant="overline">{s.you}</AppText> : null}
      </View>
      <AppText variant="labelStrong">{area}</AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: {
      minHeight: touch.min,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    // Outline, not only colour, marks your row.
    me: { borderColor: colors.accent, backgroundColor: colors.surfaceRaised },
    rank: { minWidth: spacing.xxl, textAlign: 'center' },
    name: { flex: 1, gap: spacing.xs },
  }),
);
