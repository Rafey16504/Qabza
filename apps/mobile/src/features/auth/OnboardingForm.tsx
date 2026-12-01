import { DISPLAY_NAME_MAX_LENGTH } from '@qabza/shared';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FormError } from '@/components/ui/FormError';
import { TextField } from '@/components/ui/TextField';
import { LegalLinks } from '@/features/legal/LegalLinks';
import { issueMessage, useStrings } from '@/i18n';

import { useAuth } from './authContext';
import { authErrorMessage } from './errors';
import { onboardingSchema } from './schemas';

export function OnboardingForm() {
  const t = useStrings();
  const { saveDisplayName } = useAuth();
  const [displayName, setDisplayName] = useState('');
  // Consent starts unticked and only the player can tick it.
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = onboardingSchema.safeParse({ displayName, acceptedTerms });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const isNameIssue = issue?.path[0] === 'displayName';
      setNameError(isNameIssue ? issueMessage('displayName', issue, t) : null);
      setFormError(isNameIssue ? null : issueMessage('terms', issue, t));
      return;
    }
    setNameError(null);
    setFormError(null);
    setBusy(true);
    try {
      // Moves the player on to the tabs via the root layout's guards.
      await saveDisplayName(parsed.data.displayName);
    } catch (caught) {
      setFormError(authErrorMessage(caught, t));
      setBusy(false);
    }
  };

  return (
    <>
      <TextField
        label={t.auth.displayNameLabel}
        hint={t.auth.displayNameHint}
        value={displayName}
        onChangeText={setDisplayName}
        error={nameError}
        autoComplete="nickname"
        autoCapitalize="words"
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        returnKeyType="done"
      />
      {/* The terms and privacy pages are placeholders until store release (step 31). */}
      <Checkbox label={t.auth.acceptTerms} checked={acceptedTerms} onChange={setAcceptedTerms} />
      <LegalLinks />
      <FormError message={formError} />
      <Button label={t.auth.startPlaying} busy={busy} onPress={() => void submit()} />
    </>
  );
}
