import { activityNameMaxLength, activityNameSchema } from '@qabza/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { TextField } from '@/components/ui/TextField';
import { useStrings } from '@/i18n';
import { issueMessage } from '@/i18n/validation';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

import { renameActivity } from './historyApi';

interface RenameActivityProps {
  activityId: string;
  /** The name shown now (the type's label when the activity has none). */
  name: string;
  onRenamed: (name: string) => void;
}

type RenameError = { kind: 'invalid'; message: string } | { kind: 'failed' };

/** A "Rename" button that opens an inline name field; the server stores the trimmed name. */
export function RenameActivity({ activityId, name, onRenamed }: RenameActivityProps) {
  const t = useStrings();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RenameError | null>(null);

  if (!editing) {
    return (
      <View style={styles.start}>
        <Button
          label={t.rename.action}
          variant="secondary"
          onPress={() => {
            setDraft(name);
            setError(null);
            setEditing(true);
          }}
        />
      </View>
    );
  }

  const save = () => {
    const parsed = activityNameSchema.safeParse(draft);
    if (!parsed.success) {
      setError({
        kind: 'invalid',
        message: issueMessage('activityName', parsed.error.issues[0], t),
      });
      return;
    }
    setBusy(true);
    setError(null);
    renameActivity(supabase, activityId, parsed.data).then(
      (stored) => {
        setBusy(false);
        setEditing(false);
        onRenamed(stored);
      },
      (failure: unknown) => {
        logCode('Activity rename failed', failure);
        setBusy(false);
        setError({ kind: 'failed' });
      },
    );
  };

  return (
    <View style={styles.form}>
      <TextField
        label={t.rename.label}
        value={draft}
        onChangeText={setDraft}
        maxLength={activityNameMaxLength}
        autoCapitalize="sentences"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={save}
        error={error?.kind === 'invalid' ? error.message : null}
      />
      <FormError message={error?.kind === 'failed' ? t.rename.failed : null} />
      <View style={styles.actions}>
        <Button label={t.rename.save} busy={busy} onPress={save} />
        <Button
          label={t.common.cancel}
          variant="secondary"
          disabled={busy}
          onPress={() => {
            setEditing(false);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  start: { flexDirection: 'row' },
  form: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
