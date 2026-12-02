import type { ActivityType } from '@qabza/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { useActivity } from './activityContext';
import { ActivityTypePicker } from './ActivityTypePicker';
import { RouteSlot } from './RouteSlot';

interface PrestartPanelProps {
  /** Start goes through the screen, which may need to ask for permission (or count down) first. */
  onStart: (type: ActivityType) => void;
}

/** Before recording: activity type, the route slot and one big Start (Options sits in the recorder's top bar). */
export function PrestartPanel({ onStart }: PrestartPanelProps) {
  const t = useStrings();
  const recorder = useActivity();
  const [type, setType] = useState<ActivityType>('walk');
  return (
    <View style={styles.panel}>
      <ActivityTypePicker value={type} onChange={setType} />
      <RouteSlot />
      <FormError message={recorder.error} />
      <Button
        label={t.record.start}
        size="large"
        busy={recorder.busy}
        disabled={recorder.phase === 'loading'}
        onPress={() => {
          onStart(type);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ panel: { gap: spacing.lg } });
