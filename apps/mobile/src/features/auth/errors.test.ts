import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { authErrorMessage } from './errors';

describe('authErrorMessage', () => {
  it('maps known auth error codes', () => {
    expect(authErrorMessage({ code: 'otp_expired', status: 403 }, en)).toMatch(
      /wrong or has expired/,
    );
    expect(authErrorMessage({ code: 'over_email_send_rate_limit', status: 429 }, en)).toMatch(
      /Too many codes/,
    );
  });

  it('treats any 429 as rate limiting', () => {
    expect(authErrorMessage({ status: 429 }, en)).toMatch(/Too many attempts/);
  });

  it('recognises network failures', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError' }, en)).toMatch(/Can't reach Qabza/);
    expect(authErrorMessage(new TypeError('Network request failed'), en)).toMatch(
      /Can't reach Qabza/,
    );
  });

  it('answers in Urdu from the same codes', () => {
    expect(authErrorMessage({ code: 'otp_expired' }, ur)).toBe(ur.auth.errors.otpExpired);
    expect(authErrorMessage(null, ur)).toBe(ur.auth.errors.fallback);
  });

  it('falls back without leaking the raw message', () => {
    expect(authErrorMessage({ message: 'secret detail player@example.com' }, en)).toBe(
      'Something went wrong. Please try again.',
    );
    expect(authErrorMessage(null, en)).toBe('Something went wrong. Please try again.');
  });
});
