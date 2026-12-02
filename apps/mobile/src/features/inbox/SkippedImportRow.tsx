import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatActivityDate } from '@/features/history/historyFormat';
import type { SkippedImport } from '@/features/sync/importStore';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

interface SkippedImportRowProps {
  skipped: SkippedImport;
  nowMs: number;
  onDismiss: (recordId: string) => void;
}

/** A watch workout that wasn't added: what and when, why, dismiss it. */
export function SkippedImportRow({ skipped, nowMs, onDismiss }: SkippedImportRowProps) {
  const t = useStrings();
  const title = skipped.type ? t.activityTypes.label[skipped.type] : t.sync.sourceName;
  const date = formatActivityDate(skipped.startedAtMs, nowMs, t.dates);

  return (
    <Card style={styles.card}>
      <View accessible style={styles.text}>
        <View style={styles.topLine}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="label">{date}</AppText>
        </View>
        <AppText variant="label">{t.sync.skipReasons[skipped.reason]}</AppText>
      </View>
      <View style={styles.actions}>
        <Button
          label={t.inbox.dismiss}
          accessibilityLabel={t.inbox.dismissLabel(`${title}, ${date}`)}
          variant="secondary"
          onPress={() => {
            onDismiss(skipped.recordId);
          }}
        />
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
