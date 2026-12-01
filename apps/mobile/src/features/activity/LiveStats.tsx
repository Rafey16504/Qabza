import type { ActivityType } from '@qabza/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { makeStyles, spacing } from '@/theme';

import { formatDistance, formatDuration, formatPace, formatSpeed } from './format';
import { paceSPerKm, speedKmh } from './stats';

interface LiveStatsProps {
  type: ActivityType;
  distanceM: number;
  elapsedMs: number;
}

/** Glanceable numbers: distance huge, time and pace (speed for cycling) below. Tabular digits so they don't jiggle. */
export function LiveStats({ type: activityType, distanceM, elapsedMs }: LiveStatsProps) {
  const styles = useStyles();
  const distance = formatDistance(distanceM);
  const time = formatDuration(elapsedMs);
  const third =
    activityType === 'cycle'
      ? { label: 'Avg speed', value: formatSpeed(speedKmh(distanceM, elapsedMs)), unit: 'km/h' }
      : { label: 'Avg pace', value: formatPace(paceSPerKm(distanceM, elapsedMs)), unit: '/km' };

  return (
    <View style={styles.container}>
      <View
        accessible
        accessibilityLabel={`Distance ${distance.value} ${distance.unit === 'km' ? 'kilometres' : 'metres'}`}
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
      <View style={styles.row}>
        {[{ label: 'Time', value: time, unit: '' }, third].map(({ label, value, unit }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label} ${value} ${unit}`.trim()}
            style={styles.stat}
          >
            <AppText variant="label" maxFontSizeMultiplier={heroMaxScale}>
              {label}
            </AppText>
            <View style={styles.valueRow}>
              <AppText
                variant="metric"
                style={styles.statValue}
                numberOfLines={1}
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
    unit: { color: colors.textMuted },
    row: { flexDirection: 'row', gap: spacing.md },
    stat: { flex: 1, alignItems: 'center' },
    valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
    statValue: { fontSize: type.metric.fontSize + 6, lineHeight: type.metric.lineHeight + 6 },
  }),
);
