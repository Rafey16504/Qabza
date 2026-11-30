import type { Session } from '@supabase/supabase-js';
import { createContext, use } from 'react';

import type { Profile } from './api';

export type AuthStatus = 'loading' | 'signedOut' | 'profileError' | 'needsOnboarding' | 'signedIn';

export interface AuthState {
  status: AuthStatus;
  session: Session | null;
  profile: Profile | null;
  reloadProfile: () => void;
  saveDisplayName: (displayName: string) => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
