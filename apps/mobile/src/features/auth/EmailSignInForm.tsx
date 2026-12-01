import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { issueMessage, useStrings } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { sendEmailCode } from './api';
import { authErrorMessage } from './errors';
import { emailSchema } from './schemas';

interface EmailSignInFormProps {
  onCodeSent: (email: string) => void;
}

export function EmailSignInForm({ onCodeSent }: EmailSignInFormProps) {
  const t = useStrings();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(issueMessage('email', parsed.error.issues[0], t));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await sendEmailCode(supabase, parsed.data);
      onCodeSent(parsed.data);
    } catch (caught) {
      setError(authErrorMessage(caught, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TextField
        label={t.auth.emailLabel}
        hint={t.auth.emailHint}
        value={email}
        onChangeText={setEmail}
        error={error}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        inputMode="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
      />
      <Button label={t.auth.sendCode} busy={busy} onPress={() => void submit()} />
    </>
  );
}
