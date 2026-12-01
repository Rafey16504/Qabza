import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { spacing } from '@/theme';

import { useActivity } from './activityContext';
import { CaptureResultLine } from './CaptureResultLine';
import { findGaps } from './gapDetector';
import { LiveStats } from './LiveStats';
import { UploadStatusLine } from './UploadStatusLine';

/**
 * After Finish: what it claimed (the biggest number), the totals, an honest note about signal gaps, the upload's
 * progress, and Done.
 */
export function ActivitySummary() {
  const { activity, points, distanceM, elapsedMs, dismissSummary } = useActivity();
  if (!activity) return null;
  const gaps = findGaps(points).length;
  const note =
    points.length === 0
      ? 'No location was recorded, so there is nothing to claim from this one.'
      : gaps === 0
        ? null
        : `GPS dropped out ${gaps === 1 ? 'once' : `${String(gaps)} times`}; those stretches won't count.`;

  return (
    <View style={styles.panel}>
      <AppText variant="title" accessibilityRole="header" style={styles.center}>
        Activity finished
      </AppText>
      {points.length > 0 && <CaptureResultLine activityId={activity.id} />}
      <LiveStats type={activity.type} distanceM={distanceM} elapsedMs={elapsedMs} compact />
      {note !== null && (
        <AppText variant="label" style={styles.center}>
          {note}
        </AppText>
      )}
      {points.length > 0 && <UploadStatusLine activityId={activity.id} />}
      <Button label="Done" size="large" onPress={dismissSummary} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.lg },
  center: { textAlign: 'center' },
});
