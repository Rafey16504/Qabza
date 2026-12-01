import { StyleSheet, View } from 'react-native';

import { StatTile } from '@/components/ui/StatTile';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { spacing } from '@/theme';

import type { ProfileStats as Stats } from './historyApi';
import { formatTotalDistance } from './historyFormat';

interface ProfileStatsProps {
  /** Null while loading: dashes, not zeros, so nothing looks lost. */
  stats: Stats | null;
}

/** Area held (the headline, same number as the territory card), then activities and lifetime distance. */
export function ProfileStats({ stats }: ProfileStatsProps) {
  const tileBasis = useScaledBasis(tileBasisPt);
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
        <StatTile
          key={label}
          label={label}
          value={value}
          hero={hero}
          spokenValue={value === '–' ? 'loading' : undefined}
          style={[styles.tile, tileBasis, hero && styles.heroTile]}
        />
      ))}
    </View>
  );
}

const tileBasisPt = 140;

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { flexGrow: 1 },
  heroTile: { flexBasis: '100%' },
});
