import { removeAvatar } from '@/features/progress/avatarApi';
import type { QabzaClient } from '@/lib/supabase';

// Plain functions that take the client, so integration tests can run them against the local stack.
// Email OTP, plus Google and Apple (step 27): the phone's native sheet returns an id token that Supabase verifies.

export async function sendEmailCode(client: QabzaClient, email: string): Promise<void> {
  // shouldCreateUser: the same flow signs up new players and signs in returning ones.
  const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyEmailCode(
  client: QabzaClient,
  email: string,
  code: string,
): Promise<void> {
  const { error } = await client.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw error;
}

/** Google: the id token comes from the Web OAuth client (googleAuth.ts). No nonce: the native SDK can't set one. */
export async function signInWithGoogle(client: QabzaClient, idToken: string): Promise<void> {
  const { error } = await client.auth.signInWithIdToken({ provider: 'google', token: idToken });
  if (error) throw error;
}

/** Google in a browser sheet (googleBrowserAuth.ts): the Supabase-hosted consent URL, returning to `redirectTo`. */
export async function googleSignInUrl(client: QabzaClient, redirectTo: string): Promise<string> {
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  return data.url;
}

/** Turns the PKCE code from the redirect into a session (the verifier waits in the client's storage). */
export async function finishGoogleRedirect(client: QabzaClient, code: string): Promise<void> {
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) throw error;
}

/** Apple: Apple signed the SHA-256 of `rawNonce`; Supabase checks it against the raw value (appleAuth.ts). */
export async function signInWithApple(
  client: QabzaClient,
  idToken: string,
  rawNonce: string,
): Promise<void> {
  const { error } = await client.auth.signInWithIdToken({
    provider: 'apple',
    token: idToken,
    nonce: rawNonce,
  });
  if (error) throw error;
}

/** Signing out must work offline too: if the server can't revoke the session, still end it on this device. */
export async function signOut(client: QabzaClient): Promise<void> {
  const { error } = await client.auth.signOut();
  if (!error) return;
  const local = await client.auth.signOut({ scope: 'local' });
  if (local.error) throw local.error;
}

/**
 * Deletes the auth user server-side (cascading to their data), then clears the session on this device. The profile
 * picture goes first: Storage files don't cascade, and if removing it fails the account is left intact to retry.
 */
export async function deleteAccount(client: QabzaClient): Promise<void> {
  const { data: session, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = session.session?.user.id;
  if (userId) await removeAvatar(client, userId);
  const { error } = await client.rpc('delete_account');
  if (error) throw error;
  // The refresh token died with the user, so only local sign-out is possible (and needed).
  await client.auth.signOut({ scope: 'local' });
}

export interface Profile {
  id: string;
  displayName: string | null;
}

export async function fetchProfile(client: QabzaClient, userId: string): Promise<Profile> {
  const { data, error } = await client
    .from('profiles')
    .select('id, display_name')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return { id: data.id, displayName: data.display_name };
}

export async function updateDisplayName(
  client: QabzaClient,
  userId: string,
  displayName: string,
): Promise<void> {
  const { error } = await client
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', userId);
  if (error) throw error;
}
