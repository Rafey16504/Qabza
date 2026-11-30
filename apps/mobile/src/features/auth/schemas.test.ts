import { describe, expect, it } from 'vitest';

import { emailSchema, firstIssue, onboardingSchema, otpCodeSchema } from './schemas';

describe('emailSchema', () => {
  it('trims and lower-cases', () => {
    expect(emailSchema.parse('  Player@Example.COM ')).toBe('player@example.com');
  });

  it.each(['', 'player', 'player@', '@example.com', 'a b@example.com'])('rejects %j', (value) => {
    const result = emailSchema.safeParse(value);
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssue(result.error)).toBe('Enter a valid email address.');
  });
});

describe('otpCodeSchema', () => {
  it('accepts six digits, ignoring spaces', () => {
    expect(otpCodeSchema.parse('123 456')).toBe('123456');
  });

  it.each(['12345', '1234567', '12a456', ''])('rejects %j', (value) => {
    const result = otpCodeSchema.safeParse(value);
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssue(result.error)).toBe('Enter the 6-digit code.');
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
    if (!result.success) expect(firstIssue(result.error)).toBe('Accept the terms to continue.');
  });

  it('rejects an empty name', () => {
    expect(onboardingSchema.safeParse({ displayName: ' ', acceptedTerms: true }).success).toBe(
      false,
    );
  });
});
