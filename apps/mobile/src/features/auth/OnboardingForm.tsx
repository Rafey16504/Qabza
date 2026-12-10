import { DISPLAY_NAME_MAX_LENGTH } from '@qabza/shared';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FormError } from '@/components/ui/FormError';
import { TextField } from '@/components/ui/TextField';
import { LegalLinks } from '@/features/legal/LegalLinks';
import {
  allOff,
  anyOn,
  type NotificationSettings,
} from '@/features/notifications/notificationsApi';
import {
  applyNotificationSettings,
  type ApplyResult,
} from '@/features/notifications/pushRegistration';
import { issueMessage, useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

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
  // Optional and unticked: nothing is turned on (and the system isn't asked) unless the player ticks a box.
  const [notify, setNotify] = useState<NotificationSettings>(allOff);
  const n = t.notifications;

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
    // Never blocks joining: a refused prompt or a failed save is explained once the name is saved.
    let notifyResult: ApplyResult | 'saveFailed' = 'off';
    if (anyOn(notify)) {
      notifyResult = await applyNotificationSettings(supabase, notify, null, n.channels).catch(
        (caught: unknown) => {
          logCode('Onboarding notification choice failed', caught);
          return 'saveFailed' as const;
        },
      );
    }
    try {
      // Moves the player on to the tabs via the root layout's guards.
      await saveDisplayName(parsed.data.displayName);
      const problem =
        notifyResult === 'blocked'
          ? n.blocked
          : notifyResult === 'unavailable'
            ? n.unavailable
            : notifyResult === 'saveFailed'
              ? n.saveFailed
              : null;
      if (problem !== null) {
        Alert.alert(n.onboardingProblemTitle, `${problem} ${n.onboardingProblemHint}`);
      }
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
      <View accessibilityRole="none" style={styles.notify}>
        <AppText variant="bodyStrong" accessibilityRole="header">
          {n.onboardingHeading}
        </AppText>
        <Checkbox
          label={n.onboardingTerritory}
          checked={notify.territoryTaken}
          onChange={(territoryTaken) => {
            setNotify((current) => ({ ...current, territoryTaken }));
          }}
        />
        <Checkbox
          label={n.onboardingCapture}
          checked={notify.captureReady}
          onChange={(captureReady) => {
            setNotify((current) => ({ ...current, captureReady }));
          }}
        />
        <Checkbox
          label={n.onboardingProgress}
          checked={notify.progress}
          onChange={(progress) => {
            setNotify((current) => ({ ...current, progress }));
          }}
        />
        <AppText variant="caption">{n.onboardingNote}</AppText>
      </View>
      <FormError message={formError} />
      <Button label={t.auth.startPlaying} busy={busy} onPress={() => void submit()} />
    </>
  );
}

const styles = StyleSheet.create({
  notify: { gap: spacing.sm },
});
