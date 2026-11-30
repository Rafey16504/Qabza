import { displayNameSchema } from '@qabza/shared';
import { z } from 'zod';

export const OTP_LENGTH = 6;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.').max(254, 'That email address is too long.'));

export const otpCodeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ''))
  .pipe(
    z
      .string()
      .regex(
        new RegExp(`^\\d{${String(OTP_LENGTH)}}$`),
        `Enter the ${String(OTP_LENGTH)}-digit code.`,
      ),
  );

// Terms must be ticked by the player; the form starts with it unticked.
export const onboardingSchema = z.object({
  displayName: displayNameSchema,
  acceptedTerms: z.literal(true, 'Accept the terms to continue.'),
});

/** First error message of a failed parse, for showing next to a single field. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Check this field.';
}
