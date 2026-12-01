import { useRouter, useTheme } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDistance, formatDuration } from '@/features/activity/format';

import type { ActivitySummaryRow } from './historyApi';
import { activityTypeLabel, formatActivityDate } from './historyFormat';
import { activityStatusText } from './activityStatusText';

interface ActivityRowProps {
  activity: ActivitySummaryRow;
  nowMs: number;
}

/** One history row: type and date, distance and moving time, what capture made of it. Opens the detail. */
export function ActivityRow({ activity, nowMs }: ActivityRowProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const type = activityTypeLabel(activity.type);
  const date = formatActivityDate(activity.startedAtMs, nowMs);
  const distance = formatDistance(activity.distanceM);
  const time = formatDuration(activity.movingS * 1000);
  const status = activityStatusText(activity);
  const text = { color: colors.text };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${type}, ${date}. ${distance.value} ${distance.unit}, ${time}. ${status}`}
      accessibilityHint="Opens the activity"
      onPress={() => {
        router.push({ pathname: '/profile/activity/[id]', params: { id: activity.id } });
      }}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.card, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.topLine}>
        <Text style={[styles.type, text]}>{type}</Text>
        <Text style={[styles.date, text]}>{date}</Text>
      </View>
      <Text style={[styles.numbers, text]}>{`${distance.value} ${distance.unit} · ${time}`}</Text>
      <Text style={[styles.status, text]}>{status}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    gap: 4,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
  topLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  type: { fontSize: 17, fontWeight: '600' },
  date: { fontSize: 15, opacity: 0.75 },
  numbers: { fontSize: 17, fontVariant: ['tabular-nums'] },
  status: { fontSize: 15, opacity: 0.75 },
});
