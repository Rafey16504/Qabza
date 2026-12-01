import type { z } from 'zod';

import type { Strings } from './strings/en';

// Zod schemas carry no player-facing text; a failed field is turned into a sentence here, in the player's language.

export type ValidatedField =
  'email' | 'otp' | 'displayName' | 'activityName' | 'zoneLabel' | 'terms';

export function issueMessage(
  field: ValidatedField,
  issue: z.core.$ZodIssue | undefined,
  t: Strings,
): string {
  if (!issue) return t.validation.checkField;
  const tooBig = issue.code === 'too_big' ? Number(issue.maximum) : null;
  switch (field) {
    case 'email':
      return tooBig === null ? t.validation.emailInvalid : t.validation.emailTooLong;
    case 'otp':
      return t.validation.otpFormat;
    case 'displayName':
      return tooBig === null ? t.validation.nameRequired : t.validation.tooLong(tooBig);
    case 'activityName':
      return tooBig === null ? t.validation.activityNameRequired : t.validation.tooLong(tooBig);
    case 'zoneLabel':
      return tooBig === null ? t.validation.checkField : t.validation.tooLong(tooBig);
    case 'terms':
      return t.validation.acceptTerms;
  }
}
