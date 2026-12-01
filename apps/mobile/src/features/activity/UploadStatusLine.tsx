import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { spacing, useTheme } from '@/theme';

import { retryUploadsNow } from './uploadQueue';
import { useUploadStatus } from './useUploadStatus';

/** Where the finished activity's upload stands, in words (announced politely as it changes). */
export function UploadStatusLine({ activityId }: { activityId: string }) {
  const { colors } = useTheme();
  const t = useStrings();
  const status = useUploadStatus(activityId);

  return (
    <View style={styles.wrap}>
      <View accessibilityLiveRegion="polite" style={styles.row}>
        {status === 'uploading' && <ActivityIndicator color={colors.accent} />}
        <AppText variant="label" style={styles.text}>
          {t.summary.upload[status]}
        </AppText>
      </View>
      {status === 'waiting' && (
        <Button
          label={t.summary.tryNow}
          variant="secondary"
          onPress={() => void retryUploadsNow()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  text: { flexShrink: 1, textAlign: 'center' },
});
