import type { Database } from '@qabza/shared';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { env } from './env';
import { fetchWithTimeout, requestTimeoutMs } from './fetchWithTimeout';
import { largeSecureStore } from './largeSecureStore';
import { logCode } from './logCode';
import { trackServerReach } from './network';
import { authStorageKey, parseStoredSession } from './storedSession';

export type QabzaClient = SupabaseClient<Database>;

// Supabase's own default, named so readStoredSession reads the same entry.
const storageKey = authStorageKey(env.EXPO_PUBLIC_SUPABASE_URL);

export const supabase: QabzaClient = createClient<Database>(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storage: largeSecureStore,
      storageKey,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // PKCE: the iOS browser sign-in gets a one-time code back, never tokens in the URL.
      flowType: 'pkce',
    },
    global: { fetch: trackServerReach(fetchWithTimeout(fetch, requestTimeoutMs)) },
  },
);

// Refresh tokens only while the app is in the foreground; a backgrounded app can't run timers reliably.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});

/** The session kept on this phone, even one Supabase couldn't refresh offline (storedSession.ts). */
export async function readStoredSession(): Promise<Session | null> {
  try {
    return parseStoredSession(await largeSecureStore.getItem(storageKey));
  } catch (caught) {
    logCode('Reading the stored session failed', caught);
    return null;
  }
}
