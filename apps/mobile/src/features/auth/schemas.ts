import { displayNameSchema } from '@qabza/shared';
import { z } from 'zod';

export const OTP_LENGTH = 6;

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const otpCodeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ''))
  .pipe(z.string().regex(new RegExp(`^\\d{${String(OTP_LENGTH)}}$`)));

// Terms must be ticked by the player; the form starts with it unticked. No messages here: forms turn a failed field
// into words in the player's language (i18n/validation.ts).
export const onboardingSchema = z.object({
  displayName: displayNameSchema,
  acceptedTerms: z.literal(true),
});
