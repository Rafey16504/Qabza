import type { Database } from '@qabza/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { env } from './env';
import { fetchWithTimeout, requestTimeoutMs } from './fetchWithTimeout';
import { largeSecureStore } from './largeSecureStore';

export type QabzaClient = SupabaseClient<Database>;

export const supabase: QabzaClient = createClient<Database>(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storage: largeSecureStore,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // PKCE: the iOS browser sign-in gets a one-time code back, never tokens in the URL.
      flowType: 'pkce',
    },
    global: { fetch: fetchWithTimeout(fetch, requestTimeoutMs) },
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
