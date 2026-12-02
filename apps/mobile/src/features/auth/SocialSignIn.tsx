import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { useStrings } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { signInWithApple, signInWithGoogle } from './api';
import { appleSignInAvailable, requestAppleIdToken } from './appleAuth';
import { authErrorKey, type AuthErrorKey } from './errors';
import { googleSignInConfigured, requestGoogleIdToken } from './googleAuth';

/**
 * Google + Apple buttons above the email form. Each shows only when its build is configured (and Apple only on iOS).
 * On success SessionGate moves on by itself (auth status), as with the email code.
 */
export function SocialSignIn() {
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
      if (provider === 'google') {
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

  return (
    <View style={styles.group}>
      {appleShown ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={
            scheme === 'dark'
              ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
              : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
          }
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
      <AppText variant="overline" style={styles.divider}>
        {t.auth.orEmail}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    group: { gap: spacing.md },
    apple: { height: touch.regular, width: '100%' },
    divider: { textAlign: 'center', marginTop: spacing.sm },
  }),
);
