import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { cardStyle } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { formatActivityDate } from '@/features/history/historyFormat';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, touch } from '@/theme';

import type { InboxItem } from './inboxApi';
import { inboxReasonText } from './inboxReasonText';

interface InboxRowProps {
  item: InboxItem;
  nowMs: number;
  onDismiss: (id: string) => void;
}

/** An activity that earned nothing: what and when, why, open it or dismiss it. */
export function InboxRow({ item, nowMs, onDismiss }: InboxRowProps) {
  const styles = useStyles();
  const router = useRouter();
  const t = useStrings();
  const title = item.name ?? t.activityTypes.label[item.type];
  const date = formatActivityDate(item.startedAtMs, nowMs, t.dates);
  const reasons = inboxReasonText(item, t);

  return (
    <View style={styles.card}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${date}. ${reasons.join(' ')}`}
        accessibilityHint={t.profile.rowHint}
        onPress={() => {
          router.push({ pathname: '/profile/activity/[id]', params: { id: item.id } });
        }}
        style={styles.body}
      >
        <View style={styles.topLine}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="label">{date}</AppText>
        </View>
        {reasons.map((reason) => (
          <AppText key={reason} variant="label">
            {reason}
          </AppText>
        ))}
      </PressableScale>
      <View style={styles.actions}>
        <Button
          label={t.inbox.dismiss}
          variant="secondary"
          accessibilityLabel={t.inbox.dismissLabel(title)}
          onPress={() => {
            onDismiss(item.id);
          }}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { ...cardStyle(colors), gap: spacing.sm },
    body: { gap: spacing.xs, minHeight: touch.min },
    topLine: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      columnGap: spacing.sm,
    },
    actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  }),
);
