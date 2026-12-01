import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';

import type { ProfileStats as Stats } from './historyApi';
import { formatTotalDistance } from './historyFormat';

interface ProfileStatsProps {
  /** Null while loading: dashes, not zeros, so nothing looks lost. */
  stats: Stats | null;
}

/** Area held (the headline, same number as the territory card), then activities and lifetime distance. */
export function ProfileStats({ stats }: ProfileStatsProps) {
  const { colors } = useTheme();
  const tiles = [
    { label: 'Area held', value: stats ? formatArea(stats.areaHeldM2) : '–', hero: true },
    {
      label: stats?.activityCount === 1 ? 'Activity' : 'Activities',
      value: stats ? groupThousands(stats.activityCount) : '–',
      hero: false,
    },
    { label: 'Distance', value: stats ? formatTotalDistance(stats.distanceM) : '–', hero: false },
  ];

  return (
    <View style={styles.grid}>
      {tiles.map(({ label, value, hero }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value === '–' ? 'loading' : value}`}
          style={[
            styles.tile,
            hero && styles.heroTile,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          {/* Numbers shrink to fit rather than truncate: a cut-off total reads as a different number. */}
          <Text
            selectable
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
            style={[styles.value, hero && styles.heroValue, { color: colors.text }]}
          >
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: 140,
    gap: 4,
    padding: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroTile: { flexBasis: '100%' },
  label: { fontSize: 15, opacity: 0.75 },
  value: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heroValue: { fontSize: 36 },
});
