import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { cardStyle } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { formatActivityDate } from '@/features/history/historyFormat';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch } from '@/theme';

import type { NotificationItem } from './notificationsApi';
import { notificationText } from './notificationText';
import { pushTarget, type PushData } from './pushData';

interface NotificationRowProps {
  item: NotificationItem;
  nowMs: number;
}

function targetOf(item: NotificationItem): PushData | null {
  if (item.kind === 'capture_ready') {
    return item.activityId === null ? null : { kind: 'capture_ready', activityId: item.activityId };
  }
  // A taken notice is the whole story: there's nothing of the other player's to open.
  return item.kind === 'territory_taken' ? null : { kind: item.kind };
}

/** One notification: what happened and when; opens the activity, badges or progress it's about. */
export function NotificationRow({ item, nowMs }: NotificationRowProps) {
  const styles = useStyles();
  const t = useStrings();
  const { title, body } = notificationText(item, t);
  const date = formatActivityDate(item.createdAtMs, nowMs, t.dates);
  const target = targetOf(item);
  const label = `${item.read ? '' : `${t.notifications.unread}. `}${title}. ${body} ${date}`;

  const content = (
    <>
      <View style={styles.topLine}>
        {!item.read && <View accessible={false} style={styles.dot} />}
        <AppText variant="bodyStrong" style={styles.title}>
          {title}
        </AppText>
        <AppText variant="label">{date}</AppText>
      </View>
      <AppText variant="label">{body}</AppText>
    </>
  );

  if (target === null) {
    return (
      <View accessible accessibilityLabel={label} style={styles.card}>
        {content}
      </View>
    );
  }
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        router.push(pushTarget(target), { withAnchor: true });
      }}
      style={styles.card}
    >
      {content}
    </PressableScale>
  );
}

const dotPt = spacing.sm;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { ...cardStyle(colors), gap: spacing.xs, minHeight: touch.min },
    topLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
    title: { flexShrink: 1, flexGrow: 1 },
    dot: { width: dotPt, height: dotPt, borderRadius: radius.full, backgroundColor: colors.accent },
  }),
);
