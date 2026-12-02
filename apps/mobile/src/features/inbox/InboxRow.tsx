import { useRouter } from 'expo-router';

import { formatDistance, formatDuration } from '@/features/activity/format';
import { formatActivityDate } from '@/features/history/historyFormat';
import { useStrings } from '@/i18n';

import type { InboxItem } from './inboxApi';
import { InboxCard, type InboxStat } from './InboxCard';
import { inboxReasonText } from './inboxReasonText';

interface InboxRowProps {
  item: InboxItem;
  nowMs: number;
  onDismiss: (id: string) => void;
}

/** An activity that earned nothing: what and when, why, its distance and time; open it or dismiss it. */
export function InboxRow({ item, nowMs, onDismiss }: InboxRowProps) {
  const router = useRouter();
  const t = useStrings();
  const title = item.name ?? t.activityTypes.label[item.type];
  const distance = formatDistance(item.distanceM, t.units);
  const stats: InboxStat[] = [
    { label: t.inbox.distance, value: distance.value, unit: distance.unit },
    ...(item.movingS === null
      ? []
      : [{ label: t.inbox.time, value: formatDuration(item.movingS * 1000) }]),
  ];

  return (
    <InboxCard
      title={title}
      date={formatActivityDate(item.startedAtMs, nowMs, t.dates)}
      tag={{
        label: t.inbox.tags.earnedNothing,
        icon: { ios: 'exclamationmark.circle', android: 'error' },
      }}
      reasons={inboxReasonText(item, t)}
      stats={stats}
      onOpen={{
        hint: t.profile.rowHint,
        onPress: () => {
          router.push({ pathname: '/profile/activity/[id]', params: { id: item.id } });
        },
      }}
      onDismiss={{
        label: t.inbox.dismissLabel(title),
        onPress: () => {
          onDismiss(item.id);
        },
      }}
    />
  );
}
