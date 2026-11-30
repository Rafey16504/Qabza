// Turns Supabase Auth / PostgREST errors into short messages a player can act on. Only the error code is read,
// never the email or code the player typed.
interface ErrorLike {
  code?: string | undefined;
  status?: number | undefined;
  name?: string | undefined;
  message?: string | undefined;
}

const byCode: Record<string, string> = {
  otp_expired: 'That code is wrong or has expired. Check it, or send a new one.',
  over_email_send_rate_limit: 'Too many codes sent. Wait a minute, then try again.',
  over_request_rate_limit: 'Too many attempts. Wait a minute, then try again.',
  email_address_invalid: 'Enter a valid email address.',
  signup_disabled: 'New sign-ups are paused right now.',
  user_banned: 'This account is suspended.',
};

const NETWORK_MESSAGE = "Can't reach Qabza. Check your connection and try again.";
const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

export function authErrorMessage(error: unknown): string {
  if (typeof error !== 'object' || error === null) return FALLBACK_MESSAGE;
  const { code, status, name, message } = error as ErrorLike;
  if (code !== undefined && code in byCode) return byCode[code] ?? FALLBACK_MESSAGE;
  if (status === 429) return byCode.over_request_rate_limit ?? FALLBACK_MESSAGE;
  if (
    name === 'AuthRetryableFetchError' ||
    (message?.includes('Network request failed') ?? false)
  ) {
    return NETWORK_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}
