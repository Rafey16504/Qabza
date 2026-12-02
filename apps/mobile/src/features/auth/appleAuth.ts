import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { env } from '@/lib/env';

// The only file that imports expo-apple-authentication. iOS only (Apple's native sheet); the name Apple shares on the
// first sign-in is not stored: the player picks a display name in onboarding like every other player.

/** Built with the Sign in with Apple entitlement (EXPO_PUBLIC_APPLE_SIGN_IN=on) and running on iOS. */
export const appleSignInConfigured =
  Platform.OS === 'ios' && env.EXPO_PUBLIC_APPLE_SIGN_IN === 'on';

/** Apple's own button (App Review expects it): "Continue with Apple", white on dark screens, black on light. */
export const AppleButton = AppleAuthentication.AppleAuthenticationButton;
export const appleButtonType = AppleAuthentication.AppleAuthenticationButtonType.CONTINUE;
export const appleButtonStyle = (scheme: 'dark' | 'light') =>
  scheme === 'dark'
    ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
    : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK;

export async function appleSignInAvailable(): Promise<boolean> {
  return appleSignInConfigured && (await AppleAuthentication.isAvailableAsync());
}

export type AppleIdTokenResult =
  { kind: 'token'; idToken: string; rawNonce: string } | { kind: 'cancelled' } | { kind: 'error' };

/** Apple signs the SHA-256 of a fresh nonce; Supabase gets the raw one, so a replayed token is refused. */
export async function requestAppleIdToken(): Promise<AppleIdTokenResult> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    return credential.identityToken
      ? { kind: 'token', idToken: credential.identityToken, rawNonce }
      : { kind: 'error' };
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null;
    return code === 'ERR_REQUEST_CANCELED' ? { kind: 'cancelled' } : { kind: 'error' };
  }
}
