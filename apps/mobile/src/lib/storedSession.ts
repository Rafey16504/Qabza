import type { Session } from '@supabase/supabase-js';
import { z } from 'zod';

// Supabase reports "no session" at launch when the access token has expired and the refresh fails for lack of a
// network, yet it keeps the session in storage (it removes it only when the server rejects the refresh token). The
// app reads that stored copy so an offline launch stays signed in; the next successful refresh replaces it.

/** Supabase's default storage key for a project URL (`sb-<first host label>-auth-token`), set explicitly too. */
export function authStorageKey(supabaseUrl: string): string {
  return `sb-${new URL(supabaseUrl).hostname.split('.')[0] ?? 'qabza'}-auth-token`;
}

const storedSessionSchema = z.looseObject({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  user: z.looseObject({ id: z.string().min(1) }),
});

/** The stored session JSON as a Session, or null when it is missing or not a session. */
export function parseStoredSession(raw: string | null): Session | null {
  if (!raw) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = storedSessionSchema.safeParse(json);
  // Checked the fields the app reads; the rest is Supabase's own shape, kept as stored.
  return parsed.success ? (parsed.data as unknown as Session) : null;
}
