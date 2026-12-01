import { activityNameMaxLength, activityNoteMaxLength } from '@qabza/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { FormScreen } from '@/components/ui/FormScreen';
import { TextField } from '@/components/ui/TextField';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { useActivity } from './activityContext';
import { autoName } from './autoName';
import { LiveStats } from './LiveStats';

/**
 * After hold-to-finish: the activity is paused here until the player saves it (name suggested from the time of day
 * and type, in their language; optional private note) or resumes. Nothing is uploaded before Save.
 */
export function SaveActivityScreen() {
  const t = useStrings();
  const recorder = useActivity();
  const { activity, busy } = recorder;
  const suggested = activity ? autoName(activity.startedAtMs, activity.type, t) : '';
  const [name, setName] = useState(suggested);
  const [note, setNote] = useState('');
  if (!activity) return null;

  return (
    <FormScreen title={t.save.title}>
      <LiveStats
        type={activity.type}
        distanceM={recorder.distanceM}
        elapsedMs={recorder.elapsedMs}
      />
      <TextField
        label={t.save.name}
        value={name}
        onChangeText={setName}
        maxLength={activityNameMaxLength}
        autoCapitalize="sentences"
        returnKeyType="next"
      />
      <TextField
        label={t.save.note}
        hint={t.save.noteHint}
        value={note}
        onChangeText={setNote}
        maxLength={activityNoteMaxLength}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
      />
      <FormError message={recorder.error} />
      <View style={styles.actions}>
        <Button
          label={t.save.save}
          size="large"
          busy={busy}
          onPress={() => {
            const trimmedNote = note.trim();
            void recorder.save({
              // A cleared name falls back to the suggestion: every activity has one.
              name: name.trim() === '' ? suggested : name.trim(),
              note: trimmedNote === '' ? null : trimmedNote,
            });
          }}
        />
        <Button
          label={t.record.resume}
          size="large"
          variant="secondary"
          disabled={busy}
          onPress={() => void recorder.resume()}
        />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.md },
});
