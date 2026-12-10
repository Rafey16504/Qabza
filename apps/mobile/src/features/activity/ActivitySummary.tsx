import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { useActivity } from './activityContext';
import { CaptureResultLine } from './CaptureResultLine';
import { findGaps } from './gapDetector';
import { LiveStats } from './LiveStats';
import { getServerActivityId } from './uploadQueue';
import { UploadStatusLine } from './UploadStatusLine';
import { useUploadStatus } from './useUploadStatus';

/**
 * After Finish: what it claimed (the biggest number), the totals, an honest note about signal gaps, the upload's
 * progress, a link to the activity's page once the server has it, and Done.
 */
export function ActivitySummary() {
  const t = useStrings();
  const { activity, points, distanceM, elapsedMs, steps, dismissSummary } = useActivity();
  const uploadStatus = useUploadStatus(activity?.id ?? null);
  if (!activity) return null;
  const serverId = uploadStatus === 'uploaded' ? getServerActivityId(activity.id) : undefined;
  const gaps = findGaps(points).length;
  const note =
    points.length === 0 ? t.summary.nothingRecorded : gaps === 0 ? null : t.summary.gaps(gaps);

  return (
    <View style={styles.panel}>
      <AppText variant="title" accessibilityRole="header" style={styles.center}>
        {activity.name ?? t.summary.title}
      </AppText>
      {points.length > 0 && <CaptureResultLine activityId={activity.id} />}
      <LiveStats type={activity.type} distanceM={distanceM} elapsedMs={elapsedMs} steps={steps} />
      {note !== null && (
        <AppText variant="label" style={styles.center}>
          {note}
        </AppText>
      )}
      {points.length > 0 && <UploadStatusLine activityId={activity.id} />}
      {serverId !== undefined && (
        <Button
          label={t.summary.viewActivity}
          variant="secondary"
          onPress={() => {
            router.push(
              { pathname: '/profile/activity/[id]', params: { id: serverId } },
              { withAnchor: true },
            );
          }}
        />
      )}
      <Button label={t.common.done} size="large" onPress={dismissSummary} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.lg },
  center: { textAlign: 'center' },
});
