import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { issueMessage, useStrings } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { sendEmailCode, verifyEmailCode } from './api';
import { authErrorMessage } from './errors';
import { OTP_LENGTH, otpCodeSchema } from './schemas';

interface VerifyCodeFormProps {
  email: string;
}

/** On success the session changes and the root layout's guards move the player on; nothing to navigate here. */
export function VerifyCodeForm({ email }: VerifyCodeFormProps) {
  const t = useStrings();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);

  const verify = async () => {
    const parsed = otpCodeSchema.safeParse(code);
    if (!parsed.success) {
      setError(issueMessage('otp', parsed.error.issues[0], t));
      return;
    }
    setError(null);
    setBusy('verify');
    try {
      await verifyEmailCode(supabase, email, parsed.data);
    } catch (caught) {
      setError(authErrorMessage(caught, t));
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
      setNotice(t.auth.codeSent);
    } catch (caught) {
      setError(authErrorMessage(caught, t));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <TextField
        label={t.auth.codeLabel}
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
        label={t.auth.signIn}
        busy={busy === 'verify'}
        disabled={busy !== null}
        onPress={() => void verify()}
      />
      <Button
        label={t.auth.resend}
        variant="secondary"
        busy={busy === 'resend'}
        disabled={busy !== null}
        onPress={() => void resend()}
      />
    </>
  );
}
