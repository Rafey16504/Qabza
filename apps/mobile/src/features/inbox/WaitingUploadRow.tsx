import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { WaitingUpload } from '@/features/activity/uploadStore';
import { formatActivityDate } from '@/features/history/historyFormat';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

interface WaitingUploadRowProps {
  upload: WaitingUpload;
  nowMs: number;
  onUploadNow: () => void;
  onRemove: (id: string) => void;
}

/** An activity still on this phone: waiting to upload (try now) or refused by the server (remove it). */
export function WaitingUploadRow({ upload, nowMs, onUploadNow, onRemove }: WaitingUploadRowProps) {
  const t = useStrings();
  const title = upload.name ?? t.activityTypes.label[upload.type];
  const date = formatActivityDate(upload.startedAtMs, nowMs, t.dates);
  const status =
    upload.state === 'rejected'
      ? t.inbox.rejected
      : upload.attempts > 0
        ? t.inbox.retrying
        : t.inbox.queued;

  return (
    <Card style={styles.card}>
      <View accessible style={styles.text}>
        <View style={styles.topLine}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="label">{date}</AppText>
        </View>
        <AppText variant="label">{status}</AppText>
      </View>
      <View style={styles.actions}>
        {upload.state === 'rejected' ? (
          <Button
            label={t.inbox.removeFromPhone}
            variant="secondary"
            onPress={() => {
              onRemove(upload.id);
            }}
          />
        ) : (
          <Button label={t.inbox.uploadNow} variant="secondary" onPress={onUploadNow} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  text: { gap: spacing.xs },
  topLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: spacing.sm,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
