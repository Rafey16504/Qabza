import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { StatTile } from '@/components/ui/StatTile';
import {
  formatDistance,
  formatDuration,
  formatPace,
  formatSpeed,
} from '@/features/activity/format';
import { paceSPerKm, speedKmh } from '@/features/activity/stats';
import { formatArea } from '@/lib/formatArea';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { makeStyles, spacing } from '@/theme';

import type { ActivityDetail } from './historyApi';
import { activityStatusText } from './activityStatusText';

/** Distance, moving time, pace (speed for rides), then the capture breakdown or where capture stands. */
export function ActivityDetailStats({ activity }: { activity: ActivityDetail }) {
  const styles = useStyles();
  const tileBasis = useScaledBasis(100);
  const movingMs = activity.movingS * 1000;
  const distance = formatDistance(activity.distanceM);
  const tiles = [
    { label: 'Distance', value: distance.value, unit: distance.unit },
    { label: 'Moving time', value: formatDuration(movingMs), unit: undefined },
    activity.type === 'cycle'
      ? {
          label: 'Avg speed',
          value: formatSpeed(speedKmh(activity.distanceM, movingMs)),
          unit: 'km/h',
        }
      : {
          label: 'Avg pace',
          value: formatPace(paceSPerKm(activity.distanceM, movingMs)),
          unit: '/km',
        },
  ];
  const capture = activity.capture;
  const lines = capture
    ? [
        { label: 'New territory', value: formatArea(capture.newM2), mine: true },
        { label: 'Taken from other players', value: formatArea(capture.takenM2), mine: true },
        ...(capture.tooLateM2 > 0
          ? [
              {
                label: 'Kept by players there more recently',
                value: formatArea(capture.tooLateM2),
                mine: false,
              },
            ]
          : []),
        ...(capture.loopAreaM2 > 0
          ? [{ label: 'Enclosed by loops', value: formatArea(capture.loopAreaM2), mine: false }]
          : []),
        { label: 'Covered in total', value: formatArea(capture.coveredM2), mine: false },
      ]
    : [];

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {tiles.map(({ label, value, unit }) => (
          <StatTile
            key={label}
            label={label}
            value={value}
            unit={unit}
            style={[styles.tile, tileBasis]}
          />
        ))}
      </View>
      <AppText variant="heading" accessibilityRole="header" style={styles.section}>
        Captured
      </AppText>
      {capture ? (
        lines.map(({ label, value, mine }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={styles.line}
          >
            <AppText style={styles.lineLabel}>{label}</AppText>
            <AppText
              selectable
              variant="bodyStrong"
              style={[styles.lineValue, mine && styles.mine]}
            >
              {value}
            </AppText>
          </View>
        ))
      ) : (
        <AppText>{activityStatusText(activity)}</AppText>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    container: { gap: spacing.md },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    tile: { flexGrow: 1 },
    section: { paddingTop: spacing.sm },
    line: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      columnGap: spacing.md,
    },
    lineLabel: { flexShrink: 1, color: colors.textMuted },
    lineValue: { fontVariant: ['tabular-nums'] },
    // Area that became the player's: in their territory colour (the words say it too).
    mine: { color: colors.mine },
  }),
);
