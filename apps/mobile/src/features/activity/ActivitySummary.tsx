import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';

import { useActivity } from './activityContext';
import { findGaps } from './gapDetector';
import { LiveStats } from './LiveStats';

/** After Finish: the totals, an honest note about signal gaps, and Done. */
export function ActivitySummary() {
  const { colors } = useTheme();
  const { activity, points, distanceM, elapsedMs, dismissSummary } = useActivity();
  if (!activity) return null;
  const gaps = findGaps(points).length;
  const note =
    points.length === 0
      ? 'No location was recorded, so there is nothing to claim from this one.'
      : gaps === 0
        ? 'Saved on this phone.'
        : `Saved on this phone. GPS dropped out ${gaps === 1 ? 'once' : `${String(gaps)} times`}; those stretches won't count.`;

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        Activity finished
      </Text>
      <LiveStats type={activity.type} distanceM={distanceM} elapsedMs={elapsedMs} />
      <Text style={[styles.note, { color: colors.text }]}>{note}</Text>
      <Button label="Done" size="large" onPress={dismissSummary} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 14 },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  note: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
