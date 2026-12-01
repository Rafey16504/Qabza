import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { discardLocalActivities } from '@/features/activity/recorder';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

import { deleteAccount, signOut } from './api';
import { authErrorMessage } from './errors';

/** Sign out and delete account. Deleting takes one tap plus one confirmation, as easy as signing up. */
export function AccountActions() {
  const [busy, setBusy] = useState<'signOut' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: 'signOut' | 'delete') => {
    setError(null);
    setBusy(action);
    try {
      // On success the session ends and the root layout's guards show the sign-in screen.
      await (action === 'signOut' ? signOut(supabase) : deleteAccount(supabase));
      // Raw trails stay on this phone until uploaded; they must not outlive the account that recorded them.
      await discardLocalActivities().catch((cause: unknown) => {
        console.warn('Clearing local activities failed', cause);
      });
    } catch (caught) {
      setError(authErrorMessage(caught));
      setBusy(null);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile and all your Qabza data. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void run('delete') },
      ],
    );
  };

  return (
    <View style={styles.actions}>
      <FormError message={error} />
      <Button
        label="Sign out"
        variant="secondary"
        busy={busy === 'signOut'}
        disabled={busy !== null}
        onPress={() => void run('signOut')}
      />
      <Button
        label="Delete account"
        variant="destructive"
        accessibilityHint="Permanently deletes your account and data after you confirm."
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
