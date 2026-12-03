import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import type { QabzaClient } from '@/lib/supabase';

import { finishGoogleRedirect, googleSignInUrl } from './api';
import { parseGoogleRedirect } from './googleRedirect';

// iOS builds without an iOS Google client id (googleAuth.ts googleUsesBrowser): Supabase's Google page opens in the
// system's auth sheet (ASWebAuthenticationSession), which hands the qabza://auth-callback redirect back here instead
// of routing it. Only a one-time PKCE code comes back; Qabza never sees a Google token.

export type GoogleBrowserOutcome = 'signedIn' | 'cancelled' | 'failed';

export async function signInWithGoogleBrowser(client: QabzaClient): Promise<GoogleBrowserOutcome> {
  const redirectTo = Linking.createURL('auth-callback');
  const url = await googleSignInUrl(client, redirectTo);
  const result = await WebBrowser.openAuthSessionAsync(url, redirectTo);
  if (result.type !== 'success') return 'cancelled';
  const redirect = parseGoogleRedirect(result.url);
  if (redirect.kind === 'error') return 'failed';
  await finishGoogleRedirect(client, redirect.code);
  return 'signedIn';
}
