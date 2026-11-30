import { describe, expect, it } from 'vitest';

import { authErrorMessage } from './errors';

describe('authErrorMessage', () => {
  it('maps known auth error codes', () => {
    expect(authErrorMessage({ code: 'otp_expired', status: 403 })).toMatch(/wrong or has expired/);
    expect(authErrorMessage({ code: 'over_email_send_rate_limit', status: 429 })).toMatch(
      /Too many codes/,
    );
  });

  it('treats any 429 as rate limiting', () => {
    expect(authErrorMessage({ status: 429 })).toMatch(/Too many attempts/);
  });

  it('recognises network failures', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError' })).toMatch(/Can't reach Qabza/);
    expect(authErrorMessage(new TypeError('Network request failed'))).toMatch(/Can't reach Qabza/);
  });

  it('falls back without leaking the raw message', () => {
    expect(authErrorMessage({ message: 'secret detail player@example.com' })).toBe(
      'Something went wrong. Please try again.',
    );
    expect(authErrorMessage(null)).toBe('Something went wrong. Please try again.');
  });
});
