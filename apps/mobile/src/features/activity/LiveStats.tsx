import type { ActivityType } from '@qabza/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles, spacing } from '@/theme';

import { formatDistance, formatDuration, formatPace, formatSpeed } from './format';
import { paceSPerKm, speedKmh } from './stats';

interface LiveStatsProps {
  type: ActivityType;
  distanceM: number;
  elapsedMs: number;
  /** Shown under the row when the phone counts steps (step 48); null hides it (no sensor, cycling). */
  steps?: number | null;
}

/**
 * Glanceable distance / time / pace (speed for cycling) row, under the claimed area or its estimate (the biggest
 * number on screen), with the step count under it when there is one. Tabular digits so they don't jiggle.
 */
export function LiveStats({
  type: activityType,
  distanceM,
  elapsedMs,
  steps = null,
}: LiveStatsProps) {
  const styles = useStyles();
  const t = useStrings();
  const distance = formatDistance(distanceM, t.units);
  const time = formatDuration(elapsedMs);
  const third =
    activityType === 'cycle'
      ? {
          label: t.record.stats.avgSpeed,
          value: formatSpeed(speedKmh(distanceM, elapsedMs)),
          unit: t.units.kmh,
        }
      : {
          label: t.record.stats.avgPace,
          value: formatPace(paceSPerKm(distanceM, elapsedMs)),
          unit: t.units.perKm,
        };

  const row = [
    { label: t.record.stats.distance, value: distance.value, unit: distance.unit },
    { label: t.record.stats.time, value: time, unit: '' },
    third,
  ];

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {row.map(({ label, value, unit }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={
              label === t.record.stats.distance
                ? `${label} ${distance.spoken}`
                : `${label} ${value} ${unit}`.trim()
            }
            style={styles.stat}
          >
            <AppText variant="overline" maxFontSizeMultiplier={heroMaxScale}>
              {label}
            </AppText>
            <View style={styles.valueRow}>
              <AppText variant="metric" maxFontSizeMultiplier={heroMaxScale}>
                {value}
              </AppText>
              {unit ? (
                <AppText variant="metricUnit" maxFontSizeMultiplier={heroMaxScale}>
                  {unit}
                </AppText>
              ) : null}
            </View>
          </View>
        ))}
      </View>
      {steps !== null && activityType !== 'cycle' ? (
        <AppText variant="label" maxFontSizeMultiplier={heroMaxScale} style={styles.steps}>
          {t.record.stats.steps(groupThousands(steps), steps)}
        </AppText>
      ) : null}
    </View>
  );
}

// The numbers start huge; past 1.4x large-text scaling they'd push the controls off small screens.
const heroMaxScale = 1.4;

const useStyles = makeStyles(() =>
  StyleSheet.create({
    container: { gap: spacing.sm },
    row: { flexDirection: 'row', gap: spacing.sm },
    // Sized by content (not equal thirds), so "13:36 /km" gets the room a short time leaves.
    stat: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', alignItems: 'center' },
    steps: { textAlign: 'center', fontVariant: ['tabular-nums'] },
    valueRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'baseline',
      columnGap: spacing.xs,
    },
  }),
);
