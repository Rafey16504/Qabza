import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { env } from '@/lib/env';

// The only file that imports the Google Sign-In SDK. It asks for the basic profile + email scopes only, and Qabza
// never keeps a Google access token: the id token goes straight to Supabase (api.ts signInWithGoogle).

export const googleSignInConfigured = env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID !== undefined;

/**
 * The native iOS sheet needs an iOS client id (and the URL scheme app.config.ts derives from it). Builds without one
 * (xtool installs, whose bundle id gets a prefix) sign in through Supabase's Google page instead (googleBrowserAuth.ts).
 */
export const googleUsesBrowser =
  process.env.EXPO_OS === 'ios' && env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID === undefined;

let configured = false;

function configureOnce(): void {
  if (configured) return;
  GoogleSignin.configure({
    webClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    offlineAccess: false,
  });
  configured = true;
}

export type GoogleIdTokenResult =
  | { kind: 'token'; idToken: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; reason: 'playServices' | 'noToken' | 'failed' };

/** Opens the account picker. A previous Google session is cleared first, so the player can switch accounts. */
export async function requestGoogleIdToken(): Promise<GoogleIdTokenResult> {
  configureOnce();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut();
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return { kind: 'cancelled' };
    const { idToken } = response.data;
    return idToken ? { kind: 'token', idToken } : { kind: 'error', reason: 'noToken' };
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) return { kind: 'cancelled' };
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { kind: 'error', reason: 'playServices' };
      }
    }
    return { kind: 'error', reason: 'failed' };
  }
}
