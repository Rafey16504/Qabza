import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { StatTile } from '@/components/ui/StatTile';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { spacing } from '@/theme';

import type { Progress } from './progressApi';

/** Most area ever held, the largest single claim and the biggest loop (flagged activities don't count). */
export function PersonalBests({ progress }: { progress: Progress | null }) {
  const t = useStrings();
  const p = t.progress;
  const tileBasis = useScaledBasis(tileBasisPt);
  const tiles = [
    { key: 'held', label: p.bestAreaHeld, m2: progress?.bestAreaHeldM2 },
    { key: 'claim', label: p.bestClaim, m2: progress?.bestClaimM2 },
    { key: 'loop', label: p.bestLoop, m2: progress?.bestLoopM2 },
  ];

  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {p.bests}
      </AppText>
      <View style={styles.grid}>
        {tiles.map(({ key, label, m2 }) => (
          <StatTile
            key={key}
            label={label}
            value={m2 === undefined ? '–' : formatArea(m2, t.units)}
            spokenValue={m2 === undefined ? t.common.loadingValue : undefined}
            style={[styles.tile, tileBasis]}
          />
        ))}
      </View>
    </View>
  );
}

const tileBasisPt = 140;

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { flexGrow: 1 },
});
