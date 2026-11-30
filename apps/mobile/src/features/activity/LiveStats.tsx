import type { ActivityType } from '@qabza/shared';
import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { formatDistance, formatDuration, formatPace, formatSpeed } from './format';
import { paceSPerKm, speedKmh } from './stats';

interface LiveStatsProps {
  type: ActivityType;
  distanceM: number;
  elapsedMs: number;
}

/** Glanceable numbers: distance huge, time and pace (speed for cycling) below. Tabular digits so they don't jiggle. */
export function LiveStats({ type, distanceM, elapsedMs }: LiveStatsProps) {
  const { colors } = useTheme();
  const distance = formatDistance(distanceM);
  const time = formatDuration(elapsedMs);
  const third =
    type === 'cycle'
      ? { label: 'Avg speed', value: formatSpeed(speedKmh(distanceM, elapsedMs)), unit: 'km/h' }
      : { label: 'Avg pace', value: formatPace(paceSPerKm(distanceM, elapsedMs)), unit: '/km' };
  const text = { color: colors.text };

  return (
    <View style={styles.container}>
      <View
        accessible
        accessibilityLabel={`Distance ${distance.value} ${distance.unit === 'km' ? 'kilometres' : 'metres'}`}
        style={styles.hero}
      >
        <Text
          style={[styles.heroValue, text]}
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={heroMaxScale}
        >
          {distance.value}
        </Text>
        <Text style={[styles.heroUnit, text]}>{distance.unit}</Text>
      </View>
      <View style={styles.row}>
        {[{ label: 'Time', value: time, unit: '' }, third].map(({ label, value, unit }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label} ${value} ${unit}`.trim()}
            style={styles.stat}
          >
            <Text style={[styles.statLabel, text]}>{label}</Text>
            <Text
              style={[styles.statValue, text]}
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={heroMaxScale}
            >
              {value}
              {unit ? <Text style={styles.statUnit}>{` ${unit}`}</Text> : null}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// The numbers start huge; past 1.4x large-text scaling they'd push the controls off small screens.
const heroMaxScale = 1.4;

const styles = StyleSheet.create({
  container: { gap: 8 },
  hero: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8 },
  heroValue: { fontSize: 72, fontWeight: '800', fontVariant: ['tabular-nums'], flexShrink: 1 },
  heroUnit: { fontSize: 24, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: { fontSize: 15, fontWeight: '600', opacity: 0.8 },
  statValue: { fontSize: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statUnit: { fontSize: 17, fontWeight: '600' },
});
