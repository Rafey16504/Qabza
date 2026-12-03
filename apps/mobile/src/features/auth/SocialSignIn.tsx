import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useStrings } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { signInWithApple, signInWithGoogle } from './api';
import {
  AppleButton,
  appleButtonStyle,
  appleButtonType,
  appleSignInAvailable,
  requestAppleIdToken,
} from './appleAuth';
import { authErrorKey, type AuthErrorKey } from './errors';
import { googleSignInConfigured, googleUsesBrowser, requestGoogleIdToken } from './googleAuth';
import { signInWithGoogleBrowser } from './googleBrowserAuth';

/**
 * Google + Apple buttons, with an "Or" on the side that faces the email form. Each shows only when its build is
 * configured (and Apple only on iOS); with neither, nothing shows, divider included. On success SessionGate moves on by
 * itself (auth status), as with the email code.
 */
export function SocialSignIn({ divider }: { divider: 'before' | 'after' }) {
  const t = useStrings();
  const styles = useStyles();
  const { scheme } = useTheme();
  const [appleShown, setAppleShown] = useState(false);
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<AuthErrorKey | null>(null);

  useEffect(() => {
    let live = true;
    void appleSignInAvailable().then((available) => {
      if (live) setAppleShown(available);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!googleSignInConfigured && !appleShown) return null;

  const run = async (provider: 'google' | 'apple') => {
    if (busy) return;
    setError(null);
    setBusy(provider);
    try {
      if (provider === 'google' && googleUsesBrowser) {
        const outcome = await signInWithGoogleBrowser(supabase);
        if (outcome === 'failed') setError('socialFailed');
      } else if (provider === 'google') {
        const result = await requestGoogleIdToken();
        if (result.kind === 'token') await signInWithGoogle(supabase, result.idToken);
        else if (result.kind === 'error') {
          setError(result.reason === 'playServices' ? 'googleUnavailable' : 'socialFailed');
        }
      } else {
        const result = await requestAppleIdToken();
        if (result.kind === 'token') {
          await signInWithApple(supabase, result.idToken, result.rawNonce);
        } else if (result.kind === 'error') setError('socialFailed');
      }
    } catch (caught) {
      setError(authErrorKey(caught));
    } finally {
      setBusy(null);
    }
  };

  const or = (
    <AppText variant="overline" style={styles.divider}>
      {t.auth.or}
    </AppText>
  );
  return (
    <View style={styles.group}>
      {divider === 'before' ? or : null}
      {appleShown ? (
        <AppleButton
          buttonType={appleButtonType}
          buttonStyle={appleButtonStyle(scheme)}
          cornerRadius={radius.full}
          style={styles.apple}
          onPress={() => void run('apple')}
        />
      ) : null}
      {googleSignInConfigured ? (
        <Button
          label={t.auth.continueWithGoogle}
          variant="secondary"
          busy={busy === 'google'}
          disabled={busy !== null}
          onPress={() => void run('google')}
        />
      ) : null}
      <FormError message={error ? t.auth.errors[error] : null} />
      {divider === 'after' ? or : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    group: { gap: spacing.md },
    apple: { height: touch.regular, width: '100%' },
    divider: { textAlign: 'center', marginVertical: spacing.xs },
  }),
);
