import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormError } from '@/components/ui/FormError';
import { formatActivityDate } from '@/features/history/historyFormat';
import { useStrings, type Strings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import type { SyncMessage, WorkoutSyncState } from './useWorkoutSync';

const healthConnectStore = 'market://details?id=com.google.android.apps.healthdata';

function messageText(
  message: SyncMessage | null,
  t: Strings,
): { text: string; error: boolean } | null {
  if (!message) return null;
  switch (message.kind) {
    case 'denied':
      return { text: t.sync.denied, error: true };
    case 'checkFailed':
      return { text: t.sync.checkFailed, error: true };
    case 'failed':
      return { text: t.sync.result.failed, error: true };
    case 'noAccess':
      return { text: t.sync.noAccess, error: true };
    case 'off':
      return null;
    case 'done': {
      const parts = [
        message.added > 0 ? t.sync.result.added(String(message.added)) : null,
        message.skipped > 0 ? t.sync.result.skipped(String(message.skipped)) : null,
      ].filter((part) => part !== null);
      return { text: parts.length > 0 ? parts.join(' ') : t.sync.result.nothingNew, error: false };
    }
  }
}

/** The Health Connect source: whether it's here, on or off, last sync, Sync now. */
export function HealthConnectCard({ sync }: { sync: WorkoutSyncState }) {
  const styles = useStyles();
  const t = useStrings();
  const [nowMs] = useState(() => Date.now());
  const shown = messageText(sync.message, t);
  const date = (ms: number) => formatActivityDate(ms, nowMs, t.dates);

  return (
    <Card style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">
        {t.sync.sourceName}
      </AppText>
      <Body sync={sync} date={date} />
      {shown?.error ? <FormError message={shown.text} /> : null}
      {shown && !shown.error ? (
        <AppText accessibilityLiveRegion="polite">{shown.text}</AppText>
      ) : null}
    </Card>
  );
}

function Body({ sync, date }: { sync: WorkoutSyncState; date: (ms: number) => string }) {
  const styles = useStyles();
  const t = useStrings();
  if (sync.status === null) return null;
  if (sync.status === 'unavailable' || sync.status === 'needsUpdate') {
    return (
      <View style={styles.body}>
        <AppText>{sync.status === 'unavailable' ? t.sync.unavailable : t.sync.needsUpdate}</AppText>
        <Button
          label={t.sync.getApp}
          variant="secondary"
          onPress={() => {
            void Linking.openURL(healthConnectStore);
          }}
        />
      </View>
    );
  }
  if (!sync.settings) {
    return (
      <View style={styles.body}>
        <AppText style={styles.muted}>{t.sync.off}</AppText>
        <Button label={t.sync.turnOn} busy={sync.busy} onPress={sync.turnOn} />
      </View>
    );
  }
  if (sync.status === 'noAccess') {
    return (
      <View style={styles.body}>
        <AppText>{t.sync.noAccess}</AppText>
        <Button label={t.sync.allowAccess} busy={sync.busy} onPress={sync.turnOn} />
        <Button label={t.sync.turnOff} variant="secondary" onPress={sync.turnOff} />
      </View>
    );
  }
  const { enabledAtMs, lastSyncAtMs } = sync.settings;
  return (
    <View style={styles.body}>
      <View accessible style={styles.lines}>
        <AppText variant="bodyStrong">{t.sync.onSince(date(enabledAtMs))}</AppText>
        <AppText variant="label">
          {lastSyncAtMs === null ? t.sync.neverSynced : t.sync.lastSync(date(lastSyncAtMs))}
        </AppText>
      </View>
      {sync.waitingRoutes > 0 ? (
        <AppText>{t.sync.waiting(String(sync.waitingRoutes))}</AppText>
      ) : null}
      <Button label={t.sync.syncNow} busy={sync.busy} onPress={sync.syncNow} />
      <Button label={t.sync.openSettings} variant="secondary" onPress={sync.openSettings} />
      <Button
        label={t.sync.turnOff}
        variant="secondary"
        disabled={sync.busy}
        onPress={sync.turnOff}
      />
      <AppText style={styles.muted}>{t.sync.offNote}</AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { gap: spacing.lg },
    body: { gap: spacing.md },
    lines: { gap: spacing.xs },
    muted: { color: colors.textMuted },
  }),
);
