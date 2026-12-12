import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { StatTile } from '@/components/ui/StatTile';
import {
  formatDistance,
  formatDuration,
  formatPace,
  formatSpeed,
} from '@/features/activity/format';
import { paceSPerKm, speedKmh } from '@/features/activity/stats';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';
import { tileBasis } from '@/lib/tileBasis';
import { makeStyles, spacing } from '@/theme';

import type { ActivityDetail } from './historyApi';
import { activityStatusText } from './activityStatusText';

/** Distance, moving time, pace (speed for rides), steps when counted, then the capture breakdown or where capture stands. */
export function ActivityDetailStats({ activity }: { activity: ActivityDetail }) {
  const styles = useStyles();
  const t = useStrings();
  const basis = tileBasis(tileBasisPt, useWindowDimensions().fontScale);
  const movingMs = activity.movingS * 1000;
  const distance = formatDistance(activity.distanceM, t.units);
  const tiles = [
    { label: t.record.stats.distance, value: distance.value, unit: distance.unit },
    { label: t.record.stats.movingTime, value: formatDuration(movingMs), unit: undefined },
    activity.type === 'cycle'
      ? {
          label: t.record.stats.avgSpeed,
          value: formatSpeed(speedKmh(activity.distanceM, movingMs)),
          unit: t.units.kmh,
        }
      : {
          label: t.record.stats.avgPace,
          value: formatPace(paceSPerKm(activity.distanceM, movingMs)),
          unit: t.units.perKm,
        },
    ...(activity.steps === null
      ? []
      : [{ label: t.detail.steps, value: groupThousands(activity.steps), unit: undefined }]),
  ];
  const area = (m2: number) => formatArea(m2, t.units);
  const capture = activity.capture;
  const lines = capture
    ? [
        { label: t.detail.newTerritory, value: area(capture.newM2), mine: true },
        { label: t.detail.taken, value: area(capture.takenM2), mine: true },
        ...(capture.tooLateM2 > 0
          ? [{ label: t.detail.tooLate, value: area(capture.tooLateM2), mine: false }]
          : []),
        ...(capture.loopAreaM2 > 0
          ? [{ label: t.detail.loops, value: area(capture.loopAreaM2), mine: false }]
          : []),
        { label: t.detail.covered, value: area(capture.coveredM2), mine: false },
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
            style={[styles.tile, basis]}
          />
        ))}
      </View>
      <AppText variant="heading" accessibilityRole="header" style={styles.section}>
        {t.detail.captured}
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
        <AppText>{activityStatusText(activity, t)}</AppText>
      )}
    </View>
  );
}

// Two tiles a row on a 360 pt-wide phone at normal text (100 fitted three, and "DISTANCE" broke mid-word).
const tileBasisPt = 140;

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
