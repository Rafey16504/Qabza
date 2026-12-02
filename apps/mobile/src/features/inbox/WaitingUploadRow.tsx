import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import type { WaitingUpload } from '@/features/activity/uploadStore';
import { formatActivityDate } from '@/features/history/historyFormat';
import { useStrings } from '@/i18n';

import { InboxCard } from './InboxCard';

interface WaitingUploadRowProps {
  upload: WaitingUpload;
  nowMs: number;
  onUploadNow: () => void;
  onRemove: (id: string) => void;
}

/** An activity still on this phone: waiting to upload (try now) or refused by the server (remove it). */
export function WaitingUploadRow({ upload, nowMs, onUploadNow, onRemove }: WaitingUploadRowProps) {
  const t = useStrings();
  const rejected = upload.state === 'rejected';
  const status = rejected
    ? t.inbox.rejected
    : upload.attempts > 0
      ? t.inbox.retrying
      : t.inbox.queued;

  return (
    <InboxCard
      title={upload.name ?? t.activityTypes.label[upload.type]}
      date={formatActivityDate(upload.startedAtMs, nowMs, t.dates)}
      tag={
        rejected
          ? { label: t.inbox.tags.refused, icon: { ios: 'xmark.octagon', android: 'block' } }
          : {
              label: t.inbox.tags.waiting,
              icon: { ios: 'icloud.and.arrow.up', android: 'cloud_upload' },
            }
      }
      reasons={[status]}
    >
      <View style={styles.actions}>
        {rejected ? (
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
    </InboxCard>
  );
}

const styles = StyleSheet.create({ actions: { flexDirection: 'row', justifyContent: 'flex-end' } });
