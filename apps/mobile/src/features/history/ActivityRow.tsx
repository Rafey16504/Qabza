import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { cardStyle } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { formatDistance, formatDuration } from '@/features/activity/format';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, touch } from '@/theme';

import type { ActivitySummaryRow } from './historyApi';
import { formatActivityDate } from './historyFormat';
import { activityStatusText } from './activityStatusText';

interface ActivityRowProps {
  activity: ActivitySummaryRow;
  nowMs: number;
}

/** One history row: type and date, distance and moving time, what capture made of it. Opens the detail. */
export function ActivityRow({ activity, nowMs }: ActivityRowProps) {
  const styles = useStyles();
  const router = useRouter();
  const t = useStrings();
  const typeLabel = t.activityTypes.label[activity.type];
  const date = formatActivityDate(activity.startedAtMs, nowMs, t.dates);
  const distance = formatDistance(activity.distanceM, t.units);
  const time = formatDuration(activity.movingS * 1000);
  const status = activityStatusText(activity, t);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t.profile.rowLabel(
        activity.name === null ? typeLabel : `${activity.name}, ${typeLabel}`,
        date,
        distance.spoken,
        time,
        status,
      )}
      accessibilityHint={t.profile.rowHint}
      onPress={() => {
        router.push({ pathname: '/profile/activity/[id]', params: { id: activity.id } });
      }}
      style={styles.row}
    >
      <View style={styles.topLine}>
        <AppText variant="bodyStrong">{activity.name ?? typeLabel}</AppText>
        <AppText variant="label">{date}</AppText>
      </View>
      <AppText variant="metric" style={styles.numbers}>
        {`${distance.value} ${distance.unit} · ${time}`}
      </AppText>
      <AppText variant="label">{status}</AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { ...cardStyle(colors), minHeight: touch.min, paddingVertical: spacing.md + 2 },
    topLine: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      columnGap: spacing.sm,
    },
    numbers: { fontVariant: ['tabular-nums'] },
  }),
);
