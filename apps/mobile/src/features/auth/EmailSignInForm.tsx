import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { supabase } from '@/lib/supabase';

import { sendEmailCode } from './api';
import { authErrorMessage } from './errors';
import { emailSchema, firstIssue } from './schemas';

interface EmailSignInFormProps {
  onCodeSent: (email: string) => void;
}

export function EmailSignInForm({ onCodeSent }: EmailSignInFormProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await sendEmailCode(supabase, parsed.data);
      onCodeSent(parsed.data);
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TextField
        label="Email"
        hint="We'll email you a 6-digit code. No password needed."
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
      <Button label="Send code" busy={busy} onPress={() => void submit()} />
    </>
  );
}
