import type { ActivityType } from '@qabza/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { formatDistance, formatDuration, formatPace, formatSpeed } from './format';
import { paceSPerKm, speedKmh } from './stats';

interface LiveStatsProps {
  type: ActivityType;
  distanceM: number;
  elapsedMs: number;
  /** The summary: distance joins the row, so the claimed area can be the biggest number on screen. */
  compact?: boolean;
}

/** Glanceable numbers: distance huge, time and pace (speed for cycling) below. Tabular digits so they don't jiggle. */
export function LiveStats({
  type: activityType,
  distanceM,
  elapsedMs,
  compact = false,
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

  const row = [{ label: t.record.stats.time, value: time, unit: '' }, third];
  if (compact) {
    row.unshift({ label: t.record.stats.distance, value: distance.value, unit: distance.unit });
  }

  return (
    <View style={styles.container}>
      {!compact && (
        <View
          accessible
          accessibilityLabel={`${t.record.stats.distance} ${distance.spoken}`}
          style={styles.hero}
        >
          <AppText
            variant="metricLarge"
            style={styles.heroValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={heroMaxScale}
          >
            {distance.value}
          </AppText>
          <AppText variant="heading" style={styles.unit} maxFontSizeMultiplier={heroMaxScale}>
            {distance.unit}
          </AppText>
        </View>
      )}
      <View style={styles.row}>
        {row.map(({ label, value, unit }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label} ${value} ${unit}`.trim()}
            style={styles.stat}
          >
            <AppText variant="overline" maxFontSizeMultiplier={heroMaxScale}>
              {label}
            </AppText>
            <View style={styles.valueRow}>
              <AppText
                variant="metric"
                style={!compact && styles.statValue}
                numberOfLines={compact ? undefined : 1}
                maxFontSizeMultiplier={heroMaxScale}
              >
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
    </View>
  );
}

// The numbers start huge; past 1.4x large-text scaling they'd push the controls off small screens.
const heroMaxScale = 1.4;

const useStyles = makeStyles(({ colors, type }) =>
  StyleSheet.create({
    container: { gap: spacing.sm },
    hero: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    heroValue: { flexShrink: 1 },
    // Units keep their case: "m" is metres, "M" would not be.
    unit: { color: colors.textMuted, textTransform: 'none' },
    row: { flexDirection: 'row', gap: spacing.md },
    stat: { flex: 1, alignItems: 'center' },
    valueRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'baseline',
      columnGap: spacing.xs,
    },
    statValue: { fontSize: type.metric.fontSize + 6, lineHeight: type.metric.lineHeight + 6 },
  }),
);
