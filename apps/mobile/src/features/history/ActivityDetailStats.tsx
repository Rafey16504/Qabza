import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import {
  formatDistance,
  formatDuration,
  formatPace,
  formatSpeed,
} from '@/features/activity/format';
import { paceSPerKm, speedKmh } from '@/features/activity/stats';
import { formatArea } from '@/lib/formatArea';

import type { ActivityDetail } from './historyApi';
import { activityStatusText } from './activityStatusText';

/** Distance, moving time, pace (speed for rides), then the capture breakdown or where capture stands. */
export function ActivityDetailStats({ activity }: { activity: ActivityDetail }) {
  const { colors } = useTheme();
  const text = { color: colors.text };
  const movingMs = activity.movingS * 1000;
  const distance = formatDistance(activity.distanceM);
  const tiles = [
    { label: 'Distance', value: `${distance.value} ${distance.unit}` },
    { label: 'Moving time', value: formatDuration(movingMs) },
    activity.type === 'cycle'
      ? { label: 'Avg speed', value: `${formatSpeed(speedKmh(activity.distanceM, movingMs))} km/h` }
      : { label: 'Avg pace', value: `${formatPace(paceSPerKm(activity.distanceM, movingMs))} /km` },
  ];
  const capture = activity.capture;
  const lines = capture
    ? [
        { label: 'New territory', value: formatArea(capture.newM2) },
        { label: 'Taken from other players', value: formatArea(capture.takenM2) },
        ...(capture.tooLateM2 > 0
          ? [{ label: 'Kept by players there more recently', value: formatArea(capture.tooLateM2) }]
          : []),
        ...(capture.loopAreaM2 > 0
          ? [{ label: 'Enclosed by loops', value: formatArea(capture.loopAreaM2) }]
          : []),
        { label: 'Covered in total', value: formatArea(capture.coveredM2) },
      ]
    : [];

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {tiles.map(({ label, value }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Text style={[styles.label, text]}>{label}</Text>
            <Text
              selectable
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
              style={[styles.value, text]}
            >
              {value}
            </Text>
          </View>
        ))}
      </View>
      <Text accessibilityRole="header" style={[styles.section, text]}>
        Captured
      </Text>
      {capture ? (
        lines.map(({ label, value }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={styles.line}
          >
            <Text style={[styles.lineLabel, text]}>{label}</Text>
            <Text selectable style={[styles.lineValue, text]}>
              {value}
            </Text>
          </View>
        ))
      ) : (
        <Text style={[styles.lineLabel, text]}>{activityStatusText(activity)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: 100,
    gap: 4,
    padding: 14,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 15, opacity: 0.75 },
  value: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  section: { fontSize: 20, fontWeight: '700', paddingTop: 8 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  lineLabel: { fontSize: 17, flexShrink: 1 },
  lineValue: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
