import { routeNameMaxLength, routeNameSchema } from '@qabza/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { TextField } from '@/components/ui/TextField';
import { issueMessage, useStrings } from '@/i18n';
import { spacing } from '@/theme';

interface SaveRouteFormProps {
  /** The name offered (e.g. "Route 3.20 km"); the player can change it. */
  suggestedName: string;
  busy: boolean;
  /** A save failure, already in the player's language. */
  error: string | null;
  onSave: (name: string) => void;
  onCancel: () => void;
}

/** Name the drawn route and save it (the server measures it and cuts privacy zones out). */
export function SaveRouteForm({
  suggestedName,
  busy,
  error,
  onSave,
  onCancel,
}: SaveRouteFormProps) {
  const t = useStrings();
  const [name, setName] = useState(suggestedName);
  const [nameError, setNameError] = useState<string | null>(null);

  const save = () => {
    const parsed = routeNameSchema.safeParse(name);
    if (!parsed.success) {
      setNameError(issueMessage('activityName', parsed.error.issues[0], t));
      return;
    }
    setNameError(null);
    onSave(parsed.data);
  };

  return (
    <View style={styles.form}>
      <TextField
        label={t.routes.nameLabel}
        value={name}
        onChangeText={setName}
        maxLength={routeNameMaxLength}
        autoCapitalize="sentences"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={save}
        error={nameError}
      />
      <FormError message={error} />
      <View style={styles.actions}>
        <Button label={t.routes.save} busy={busy} onPress={save} />
        <Button label={t.common.cancel} variant="secondary" disabled={busy} onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
