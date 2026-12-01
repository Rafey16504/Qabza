import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { issueMessage } from '@/i18n/validation';

import { emailSchema, onboardingSchema, otpCodeSchema } from './schemas';

describe('emailSchema', () => {
  it('trims and lower-cases', () => {
    expect(emailSchema.parse('  Player@Example.COM ')).toBe('player@example.com');
  });

  it.each(['', 'player', 'player@', '@example.com', 'a b@example.com'])('rejects %j', (value) => {
    const result = emailSchema.safeParse(value);
    expect(result.success).toBe(false);
    if (!result.success)
      expect(issueMessage('email', result.error.issues[0], en)).toBe(en.validation.emailInvalid);
  });
});

describe('otpCodeSchema', () => {
  it('accepts six digits, ignoring spaces', () => {
    expect(otpCodeSchema.parse('123 456')).toBe('123456');
  });

  it.each(['12345', '1234567', '12a456', ''])('rejects %j', (value) => {
    const result = otpCodeSchema.safeParse(value);
    expect(result.success).toBe(false);
    if (!result.success)
      expect(issueMessage('otp', result.error.issues[0], en)).toBe(en.validation.otpFormat);
  });
});

describe('onboardingSchema', () => {
  it('accepts a name with terms accepted', () => {
    expect(onboardingSchema.parse({ displayName: ' Ali ', acceptedTerms: true })).toEqual({
      displayName: 'Ali',
      acceptedTerms: true,
    });
  });

  it('rejects when terms are not accepted', () => {
    const result = onboardingSchema.safeParse({ displayName: 'Ali', acceptedTerms: false });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(issueMessage('terms', result.error.issues[0], en)).toBe(en.validation.acceptTerms);
  });

  it('rejects an empty name', () => {
    expect(onboardingSchema.safeParse({ displayName: ' ', acceptedTerms: true }).success).toBe(
      false,
    );
  });
});
