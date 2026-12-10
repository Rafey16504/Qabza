import { StyleSheet, View } from 'react-native';

import { StatTile } from '@/components/ui/StatTile';
import { useStrings } from '@/i18n';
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

/** Area held (the headline, same number as the territory card), then activities, lifetime distance and steps. */
export function ProfileStats({ stats }: ProfileStatsProps) {
  const t = useStrings();
  const tileBasis = useScaledBasis(tileBasisPt);
  const tiles = [
    {
      key: 'area',
      label: t.profile.areaHeld,
      value: stats ? formatArea(stats.areaHeldM2, t.units) : '–',
      hero: true,
    },
    {
      key: 'activities',
      label: stats?.activityCount === 1 ? t.profile.activity : t.profile.activities,
      value: stats ? groupThousands(stats.activityCount) : '–',
      hero: false,
    },
    {
      key: 'distance',
      label: t.profile.distance,
      value: stats ? formatTotalDistance(stats.distanceM, t.units) : '–',
      hero: false,
    },
    {
      key: 'steps',
      label: t.profile.steps,
      value: stats ? groupThousands(stats.steps) : '–',
      hero: false,
    },
  ];

  return (
    <View style={styles.grid}>
      {tiles.map(({ key, label, value, hero }) => (
        <StatTile
          key={key}
          label={label}
          value={value}
          hero={hero}
          spokenValue={value === '–' ? t.common.loadingValue : undefined}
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
