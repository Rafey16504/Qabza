import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { spacing, useTheme } from '@/theme';

import { retryUploadsNow, type UploadStatus } from './uploadQueue';
import { useUploadStatus } from './useUploadStatus';

const messages: Record<UploadStatus, string> = {
  queued: 'Saved on this phone. Uploading next.',
  uploading: 'Uploading…',
  waiting: "Waiting for network. It uploads by itself when you're back online.",
  uploaded: 'Saved.',
  rejected: "The server couldn't accept this trail, so it won't count.",
  empty: 'Not enough location was recorded to claim anything.',
};

/** Where the finished activity's upload stands, in words (announced politely as it changes). */
export function UploadStatusLine({ activityId }: { activityId: string }) {
  const { colors } = useTheme();
  const status = useUploadStatus(activityId);

  return (
    <View style={styles.wrap}>
      <View accessibilityLiveRegion="polite" style={styles.row}>
        {status === 'uploading' && <ActivityIndicator color={colors.accent} />}
        <AppText variant="label" style={styles.text}>
          {messages[status]}
        </AppText>
      </View>
      {status === 'waiting' && (
        <Button label="Try now" variant="secondary" onPress={() => void retryUploadsNow()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  text: { flexShrink: 1, textAlign: 'center' },
});
