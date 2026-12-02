import type { Strings } from '@/i18n/strings/en';

// Turns Supabase Auth / PostgREST errors into short messages a player can act on, in their language. Only the error
// code is read, never the email or code the player typed.
interface ErrorLike {
  code?: string | undefined;
  status?: number | undefined;
  name?: string | undefined;
  message?: string | undefined;
}

export type AuthErrorKey = keyof Strings['auth']['errors'];
type AuthMessage = AuthErrorKey;

const byCode: Record<string, AuthMessage> = {
  otp_expired: 'otpExpired',
  over_email_send_rate_limit: 'emailRateLimit',
  over_request_rate_limit: 'requestRateLimit',
  email_address_invalid: 'emailInvalid',
  signup_disabled: 'signupDisabled',
  user_banned: 'userBanned',
  provider_disabled: 'providerDisabled',
};

export function authErrorMessage(error: unknown, t: Strings): string {
  return t.auth.errors[authErrorKey(error)];
}

export function authErrorKey(error: unknown): AuthMessage {
  if (typeof error !== 'object' || error === null) return 'fallback';
  const { code, status, name, message } = error as ErrorLike;
  const known = code === undefined ? undefined : byCode[code];
  if (known) return known;
  if (status === 429) return 'requestRateLimit';
  if (
    name === 'AuthRetryableFetchError' ||
    (message?.includes('Network request failed') ?? false)
  ) {
    return 'network';
  }
  return 'fallback';
}
