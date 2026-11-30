import { useTheme } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';

import { retryUploadsNow, type UploadStatus } from './uploadQueue';
import { useUploadStatus } from './useUploadStatus';

const messages: Record<UploadStatus, string> = {
  queued: 'Saved on this phone. Uploading next.',
  uploading: 'Uploading…',
  waiting: "Waiting for network. It uploads by itself when you're back online.",
  uploaded: 'Uploaded. Your territory is worked out on the server.',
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
        {status === 'uploading' && <ActivityIndicator color={colors.text} />}
        <Text style={[styles.text, { color: colors.text }]}>{messages[status]}</Text>
      </View>
      {status === 'waiting' && (
        <Button label="Try now" variant="secondary" onPress={() => void retryUploadsNow()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  text: { flexShrink: 1, fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
