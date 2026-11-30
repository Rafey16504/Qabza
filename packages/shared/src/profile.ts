import { z } from 'zod';

// Matches the public.profiles check constraint (1–40 characters after trimming).
export const DISPLAY_NAME_MAX_LENGTH = 40;

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a display name.')
  .max(DISPLAY_NAME_MAX_LENGTH, `Use ${String(DISPLAY_NAME_MAX_LENGTH)} characters or fewer.`);

export type DisplayName = z.infer<typeof displayNameSchema>;
