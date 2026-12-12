import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { discardLocalActivities, hasUnfinishedActivity } from '@/features/activity/recorder';
import { forgetPushToken } from '@/features/notifications/pushRegistration';
import { clearFollowedRoute } from '@/features/routes/followedRoute';
import { clearSyncSettings } from '@/features/sync/syncSettings';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { clearOwnCaches } from '@/lib/ownCache';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

import { deleteAccount, signOut } from './api';
import { authErrorMessage } from './errors';

/** Sign out and delete account. Deleting takes one tap plus one confirmation, as easy as signing up. Signing out asks
 * first only while an activity is recording or paused, since it discards it. */
export function AccountActions() {
  const t = useStrings();
  const [busy, setBusy] = useState<'signOut' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: 'signOut' | 'delete') => {
    setError(null);
    setBusy(action);
    try {
      // Pushes for this account stop reaching this phone (deleting the account removes its devices anyway).
      if (action === 'signOut') await forgetPushToken(supabase);
      // On success the session ends and the root layout's guards show the sign-in screen.
      await (action === 'signOut' ? signOut(supabase) : deleteAccount(supabase));
      // Raw trails stay on this phone until uploaded; they must not outlive the account that recorded them.
      await discardLocalActivities().catch((cause: unknown) => {
        console.warn('Clearing local activities failed', cause);
      });
      await clearFollowedRoute();
      await clearOwnCaches();
      await clearSyncSettings();
    } catch (caught) {
      setError(authErrorMessage(caught, t));
      setBusy(null);
    }
  };

  const confirmSignOut = async () => {
    const recording = await hasUnfinishedActivity().catch((cause: unknown) => {
      logCode('Checking for a recording failed', cause);
      return true;
    });
    if (!recording) {
      void run('signOut');
      return;
    }
    Alert.alert(t.auth.signOutRecordingTitle, t.auth.signOutRecordingBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.auth.signOutRecordingConfirm,
        style: 'destructive',
        onPress: () => void run('signOut'),
      },
    ]);
  };

  const confirmDelete = () => {
    Alert.alert(t.auth.deleteConfirmTitle, t.auth.deleteConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.auth.deleteConfirm, style: 'destructive', onPress: () => void run('delete') },
    ]);
  };

  return (
    <View style={styles.actions}>
      <FormError message={error} />
      <Button
        label={t.auth.signOut}
        variant="secondary"
        busy={busy === 'signOut'}
        disabled={busy !== null}
        onPress={() => void confirmSignOut()}
      />
      <Button
        label={t.auth.deleteAccount}
        variant="destructive"
        accessibilityHint={t.auth.deleteHint}
        busy={busy === 'delete'}
        disabled={busy !== null}
        onPress={confirmDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.md, alignSelf: 'stretch' },
});
