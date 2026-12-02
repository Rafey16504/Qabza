import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { cardStyle } from '@/components/ui/Card';
import { formatDistance, formatDuration } from '@/features/activity/format';
import { useStrings } from '@/i18n';
import { formatAreaParts } from '@/lib/formatArea';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { makeStyles, spacing } from '@/theme';

import { formatFeedDay, type FeedEntry } from './feedApi';
import { PlayerAvatar } from './PlayerAvatar';

interface FeedRowProps {
  entry: FeedEntry;
  uri: string | undefined;
  nowMs: number;
}

/** One finished activity in the feed: who, what and which day, then distance, moving time and the land it claimed. */
export function FeedRow({ entry, uri, nowMs }: FeedRowProps) {
  const styles = useStyles();
  const t = useStrings();
  const f = t.feed;
  const basis = useScaledBasis(96);
  const typeLabel = t.activityTypes.label[entry.type];
  const day = formatFeedDay(entry.endedOn, nowMs, t.dates);
  const distance = formatDistance(entry.distanceM, t.units);
  const time = formatDuration(entry.movingS * 1000);
  const claimed = formatAreaParts(entry.claimedM2, t.units);
  const who = entry.isMe ? f.you : entry.displayName;
  const title = entry.activityName ?? typeLabel;

  const stats = [
    { label: f.distance, value: distance.value, unit: distance.unit },
    { label: f.time, value: time, unit: undefined },
    { label: f.claimed, value: claimed.value, unit: claimed.unit },
  ];

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={f.rowLabel(
        who,
        title,
        typeLabel,
        day,
        distance.spoken,
        time,
        `${claimed.value} ${claimed.unit}`,
      )}
    >
      <View style={styles.header}>
        <PlayerAvatar uri={uri} displayName={entry.displayName} highlighted={entry.isMe} />
        <View style={styles.who}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {who}
          </AppText>
          {/* Unnamed activities take the type as their title, so it isn't repeated here. */}
          <AppText variant="label">
            {entry.activityName === null ? day : f.typeAndDay(typeLabel, day)}
          </AppText>
        </View>
      </View>
      <AppText variant="heading" numberOfLines={2} style={styles.title}>
        {title}
      </AppText>
      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.label} style={[styles.stat, basis]}>
            <AppText variant="overline">{stat.label}</AppText>
            <View style={styles.valueRow}>
              <AppText variant="metric" style={styles.value}>
                {stat.value}
              </AppText>
              {stat.unit ? <AppText variant="metricUnit">{stat.unit}</AppText> : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { ...cardStyle(colors), gap: spacing.md },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    who: { flex: 1, gap: spacing.xxs },
    // An activity name is the player's own words: keep their capitals.
    title: { textTransform: 'none' },
    stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.sm, columnGap: spacing.lg },
    stat: { flexGrow: 1, gap: spacing.xxs },
    valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs },
    value: { fontVariant: ['tabular-nums'] },
  }),
);
