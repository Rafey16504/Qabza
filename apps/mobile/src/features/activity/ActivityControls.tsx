import type { ActivityType } from '@qabza/shared';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { useActivity } from './activityContext';
import { ActivitySummary } from './ActivitySummary';
import { ActivityTypePicker } from './ActivityTypePicker';
import { LiveStats } from './LiveStats';

interface ActivityControlsProps {
  /** Start goes through the screen, which may need to ask for permission first. */
  onStart: (type: ActivityType) => void;
}

/** The bottom panel of the Record tab, per recorder phase. Big targets: these get tapped mid-run. */
export function ActivityControls({ onStart }: ActivityControlsProps) {
  const styles = useStyles();
  const t = useStrings();
  const recorder = useActivity();
  const [type, setType] = useState<ActivityType>('walk');
  const { phase, activity, busy } = recorder;

  const confirmFinish = () => {
    if (!activity) return;
    Alert.alert(t.record.finishTitle, t.record.finishBody(t.activityTypes.noun[activity.type]), [
      { text: t.record.keepGoing, style: 'cancel' },
      { text: t.record.finish, onPress: () => void recorder.finish() },
    ]);
  };

  if (phase === 'finished' && activity) {
    return <ActivitySummary />;
  }

  if (phase === 'idle' || !activity) {
    return (
      <View style={styles.panel}>
        <ActivityTypePicker value={type} onChange={setType} />
        <FormError message={recorder.error} />
        <Button
          label={t.record.start}
          size="large"
          busy={busy}
          disabled={phase === 'loading'}
          onPress={() => {
            onStart(type);
          }}
        />
      </View>
    );
  }

  const paused = activity.status === 'paused';
  const noun = t.activityTypes.noun[activity.type];
  const status =
    phase === 'interrupted'
      ? t.record.unfinished(noun)
      : paused
        ? t.record.paused
        : t.record.recording(noun);

  return (
    <View style={styles.panel}>
      <View style={styles.statusRow}>
        {phase === 'active' && !paused && <View accessible={false} style={styles.liveDot} />}
        <AppText variant="bodyStrong" accessibilityRole="header" style={styles.status}>
          {status}
        </AppText>
      </View>
      <LiveStats
        type={activity.type}
        distanceM={recorder.distanceM}
        elapsedMs={recorder.elapsedMs}
      />
      <FormError message={recorder.error} />
      {phase === 'active' && !paused ? (
        <Button
          label={t.record.pause}
          size="large"
          busy={busy}
          onPress={() => void recorder.pause()}
        />
      ) : (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button
              label={t.record.finish}
              size="large"
              variant="secondary"
              disabled={busy}
              onPress={confirmFinish}
            />
          </View>
          <View style={styles.flex}>
            <Button
              label={t.record.resume}
              size="large"
              busy={busy}
              onPress={() => void recorder.resume()}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    panel: { gap: spacing.lg },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    // The glanceable "recording" cue; the words beside it carry the meaning.
    liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
    status: { textAlign: 'center', flexShrink: 1 },
    row: { flexDirection: 'row', gap: spacing.md },
    flex: { flex: 1 },
  }),
);
