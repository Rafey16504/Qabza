import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useStrings } from '@/i18n';
import { useLargeText } from '@/lib/useLargeText';
import { makeStyles, spacing } from '@/theme';

import { useActivity } from './activityContext';
import { ClaimEstimateHero } from './ClaimEstimateHero';
import { HoldToFinish } from './HoldToFinish';
import { LiveStats } from './LiveStats';

/**
 * While recording (or paused, or left unfinished by a closed app): the claim estimate as the big number, then
 * distance / time / pace, then big controls. Recording shows only Pause; paused shows Resume and hold-to-finish, so a
 * stray tap can never end a run.
 */
export function RecordingPanel() {
  const styles = useStyles();
  const t = useStrings();
  const recorder = useActivity();
  // Large text: two buttons side by side would break "Resume" mid-word.
  const stacked = useLargeText();
  const { phase, activity, busy } = recorder;
  if (!activity) return null;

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
      <ClaimEstimateHero claim={recorder.claim} />
      <LiveStats
        type={activity.type}
        distanceM={recorder.distanceM}
        elapsedMs={recorder.elapsedMs}
        steps={recorder.steps}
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
        <View style={[styles.row, stacked && styles.stacked]}>
          <View style={!stacked && styles.flex}>
            <HoldToFinish disabled={busy} onFinish={() => void recorder.review()} />
          </View>
          <View style={!stacked && styles.flex}>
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
    stacked: { flexDirection: 'column' },
    flex: { flex: 1 },
  }),
);
