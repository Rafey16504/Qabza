import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { spacing } from '@/theme';

import type { Rival, RivalDirection } from './progressApi';

/**
 * The players this one took the most ground from, and who took the most from them: names and area only (never where
 * or when, game-design.md §3).
 */
export function RivalList({ rivals }: { rivals: Rival[] }) {
  const t = useStrings();
  const p = t.progress;
  const groups: { direction: RivalDirection; title: string }[] = [
    { direction: 'tookFrom', title: p.tookFrom },
    { direction: 'tookYours', title: p.tookYours },
  ];

  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {p.rivals}
      </AppText>
      {rivals.length === 0 ? <AppText variant="label">{p.noRivals}</AppText> : null}
      {groups.map(({ direction, title }) => {
        const list = rivals.filter((rival) => rival.direction === direction);
        if (list.length === 0) return null;
        return (
          <Card key={direction} style={styles.group}>
            <AppText variant="overline">{title}</AppText>
            {list.map((rival) => {
              const area = formatArea(rival.areaM2, t.units);
              return (
                <View
                  key={rival.rank}
                  style={styles.row}
                  accessible
                  accessibilityLabel={p.rivalRow(rival.displayName, area)}
                >
                  <AppText variant="bodyStrong" style={styles.name} numberOfLines={2}>
                    {rival.displayName}
                  </AppText>
                  <AppText variant="labelStrong">{area}</AppText>
                </View>
              );
            })}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  group: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    columnGap: spacing.md,
  },
  name: { flexShrink: 1 },
});
