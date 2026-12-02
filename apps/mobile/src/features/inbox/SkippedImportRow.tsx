import type { SkippedImport } from '@/features/sync/importStore';
import { formatActivityDate } from '@/features/history/historyFormat';
import { useStrings } from '@/i18n';

import { InboxCard } from './InboxCard';

interface SkippedImportRowProps {
  skipped: SkippedImport;
  nowMs: number;
  onDismiss: (recordId: string) => void;
}

/** A watch workout that wasn't added: what and when, why, dismiss it. */
export function SkippedImportRow({ skipped, nowMs, onDismiss }: SkippedImportRowProps) {
  const t = useStrings();
  const title = skipped.type
    ? t.activityTypes.label[skipped.type]
    : t.sync.stores[skipped.source].name;
  const date = formatActivityDate(skipped.startedAtMs, nowMs, t.dates);
  return (
    <InboxCard
      title={title}
      date={date}
      tag={{ label: t.inbox.tags.notAdded, icon: { ios: 'applewatch', android: 'watch' } }}
      reasons={[t.sync.skipReasons[skipped.reason]]}
      onDismiss={{
        label: t.inbox.dismissLabel(`${title}, ${date}`),
        onPress: () => {
          onDismiss(skipped.recordId);
        },
      }}
    />
  );
}
