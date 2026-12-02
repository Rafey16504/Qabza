import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { isDetachedRow, type LeaderboardEntry } from './leaderboardApi';
import { LeaderboardRow } from './LeaderboardRow';
import { useAvatarUrls } from './useAvatarUrls';

interface LeaderboardListProps {
  /** Null while the first load is running. */
  entries: LeaderboardEntry[] | null;
  /** Shown when the board has no rows. */
  emptyText: string;
}

/** A board's rows; the player's own row, when it is further down, follows a gap. */
export function LeaderboardList({ entries, emptyText }: LeaderboardListProps) {
  const t = useStrings();
  const urls = useAvatarUrls(entries?.map((entry) => entry.avatarPath) ?? []);
  if (entries === null) return null;
  if (entries.length === 0) return <AppText variant="label">{emptyText}</AppText>;

  const onBoard = entries.some((entry) => entry.isMe);
  return (
    <View style={styles.section}>
      <Card style={styles.list}>
        {entries.map((entry, index) => (
          <Fragment key={entry.place}>
            {isDetachedRow(entries, index) ? (
              <AppText variant="label" style={styles.gap} accessible={false}>
                ⋯
              </AppText>
            ) : null}
            <LeaderboardRow
              entry={entry}
              uri={entry.avatarPath ? urls[entry.avatarPath] : undefined}
            />
          </Fragment>
        ))}
      </Card>
      {onBoard ? null : <AppText variant="caption">{t.social.notOnBoard}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  list: { gap: spacing.xs, padding: spacing.sm },
  gap: { textAlign: 'center' },
});
