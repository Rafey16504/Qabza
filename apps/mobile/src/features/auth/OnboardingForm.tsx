import { DISPLAY_NAME_MAX_LENGTH } from '@qabza/shared';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FormError } from '@/components/ui/FormError';
import { TextField } from '@/components/ui/TextField';

import { useAuth } from './authContext';
import { authErrorMessage } from './errors';
import { onboardingSchema } from './schemas';

export function OnboardingForm() {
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
      setNameError(isNameIssue ? issue.message : null);
      setFormError(isNameIssue ? null : (issue?.message ?? null));
      return;
    }
    setNameError(null);
    setFormError(null);
    setBusy(true);
    try {
      // Moves the player on to the tabs via the root layout's guards.
      await saveDisplayName(parsed.data.displayName);
    } catch (caught) {
      setFormError(authErrorMessage(caught));
      setBusy(false);
    }
  };

  return (
    <>
      <TextField
        label="Display name"
        hint="Other players see this next to your territory."
        value={displayName}
        onChangeText={setDisplayName}
        error={nameError}
        autoComplete="nickname"
        autoCapitalize="words"
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        returnKeyType="done"
      />
      {/* Terms and privacy policy pages are written before store release (step 21). */}
      <Checkbox
        label="I accept the Qabza terms and privacy policy."
        checked={acceptedTerms}
        onChange={setAcceptedTerms}
      />
      <FormError message={formError} />
      <Button label="Start playing" busy={busy} onPress={() => void submit()} />
    </>
  );
}
