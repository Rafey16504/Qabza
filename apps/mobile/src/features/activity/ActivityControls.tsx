import type { ActivityType } from '@qabza/shared';
import { useTheme } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';

import { useActivity } from './activityContext';
import { ActivitySummary } from './ActivitySummary';
import { ActivityTypePicker } from './ActivityTypePicker';
import { LiveStats } from './LiveStats';

interface ActivityControlsProps {
  /** Start goes through the screen, which may need to ask for permission first. */
  onStart: (type: ActivityType) => void;
}

const typeNames: Record<ActivityType, string> = { walk: 'walk', run: 'run', cycle: 'ride' };

/** The bottom panel of the Record tab, per recorder phase. Big targets: these get tapped mid-run. */
export function ActivityControls({ onStart }: ActivityControlsProps) {
  const { colors } = useTheme();
  const recorder = useActivity();
  const [type, setType] = useState<ActivityType>('walk');
  const { phase, activity, busy } = recorder;

  const confirmFinish = () => {
    if (!activity) return;
    Alert.alert(
      'Finish activity?',
      `This stops recording and saves your ${typeNames[activity.type]}.`,
      [
        { text: 'Keep going', style: 'cancel' },
        { text: 'Finish', onPress: () => void recorder.finish() },
      ],
    );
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
          label="Start"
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
  const status =
    phase === 'interrupted'
      ? `Unfinished ${typeNames[activity.type]}: Qabza closed while recording.`
      : paused
        ? 'Paused'
        : `Recording ${typeNames[activity.type]}`;

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={[styles.status, { color: colors.text }]}>
        {status}
      </Text>
      <LiveStats
        type={activity.type}
        distanceM={recorder.distanceM}
        elapsedMs={recorder.elapsedMs}
      />
      <FormError message={recorder.error} />
      {phase === 'active' && !paused ? (
        <Button label="Pause" size="large" busy={busy} onPress={() => void recorder.pause()} />
      ) : (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button
              label="Finish"
              size="large"
              variant="secondary"
              disabled={busy}
              onPress={confirmFinish}
            />
          </View>
          <View style={styles.flex}>
            <Button
              label="Resume"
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

const styles = StyleSheet.create({
  panel: { gap: 14 },
  status: { fontSize: 17, fontWeight: '600', textAlign: 'center' },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
