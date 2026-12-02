import { friendCodeSchema } from '@qabza/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import type { RequestResult } from './friendsApi';

type Outcome = { kind: 'result'; result: RequestResult } | { kind: 'invalid' } | { kind: 'failed' };

const goodResults: readonly RequestResult[] = ['sent', 'accepted'];

interface AddFriendFormProps {
  /** From an invite link: filled in, never sent until the player taps Add. */
  initialCode: string;
  onAdd: (code: string) => Promise<RequestResult | null>;
}

/** Enter a friend's code to send a request; the answer is announced. */
export function AddFriendForm({ initialCode, onAdd }: AddFriendFormProps) {
  const t = useStrings();
  const s = t.social;
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const submit = () => {
    const parsed = friendCodeSchema.safeParse(code);
    if (!parsed.success) {
      setOutcome({ kind: 'invalid' });
      return;
    }
    setBusy(true);
    setOutcome(null);
    void onAdd(parsed.data).then((result) => {
      setBusy(false);
      setOutcome(result ? { kind: 'result', result } : { kind: 'failed' });
      if (result && goodResults.includes(result)) setCode('');
    });
  };

  const error =
    outcome?.kind === 'invalid'
      ? s.invalidCode
      : outcome?.kind === 'failed'
        ? s.requestFailed
        : outcome?.kind === 'result' && !goodResults.includes(outcome.result)
          ? s.results[outcome.result]
          : null;
  const success =
    outcome?.kind === 'result' && goodResults.includes(outcome.result)
      ? s.results[outcome.result]
      : null;

  return (
    <View style={styles.form}>
      <TextField
        label={s.addLabel}
        hint={s.addHint}
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={12}
        error={error}
        onSubmitEditing={submit}
        returnKeyType="send"
      />
      {success ? (
        <AppText variant="labelStrong" accessibilityLiveRegion="polite" accessibilityRole="alert">
          {success}
        </AppText>
      ) : null}
      <Button label={s.addButton} onPress={submit} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
