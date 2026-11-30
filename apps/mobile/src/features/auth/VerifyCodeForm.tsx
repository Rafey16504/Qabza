import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { supabase } from '@/lib/supabase';

import { sendEmailCode, verifyEmailCode } from './api';
import { authErrorMessage } from './errors';
import { firstIssue, OTP_LENGTH, otpCodeSchema } from './schemas';

interface VerifyCodeFormProps {
  email: string;
}

/** On success the session changes and the root layout's guards move the player on; nothing to navigate here. */
export function VerifyCodeForm({ email }: VerifyCodeFormProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);

  const verify = async () => {
    const parsed = otpCodeSchema.safeParse(code);
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setError(null);
    setBusy('verify');
    try {
      await verifyEmailCode(supabase, email, parsed.data);
    } catch (caught) {
      setError(authErrorMessage(caught));
      setBusy(null);
    }
  };

  const resend = async () => {
    setError(null);
    setNotice(null);
    setBusy('resend');
    try {
      await sendEmailCode(supabase, email);
      setCode('');
      setNotice('New code sent.');
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <TextField
        label="6-digit code"
        hint={notice ?? undefined}
        value={code}
        onChangeText={setCode}
        error={error}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        inputMode="numeric"
        keyboardType="number-pad"
        maxLength={OTP_LENGTH + 1}
        returnKeyType="done"
        onSubmitEditing={() => void verify()}
      />
      <Button
        label="Sign in"
        busy={busy === 'verify'}
        disabled={busy !== null}
        onPress={() => void verify()}
      />
      <Button
        label="Send a new code"
        variant="secondary"
        busy={busy === 'resend'}
        disabled={busy !== null}
        onPress={() => void resend()}
      />
    </>
  );
}
