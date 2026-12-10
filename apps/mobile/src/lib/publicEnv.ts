import { z } from 'zod';

// Blank lines in .env arrive as '', which should mean "not set" (so: missing) rather than an invalid value.
const required = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

// Only EXPO_PUBLIC_* names: everything here is bundled into the app and is public.
export const publicEnvSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: required(z.url()),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: required(z.string().min(1)),
  // Public (pk.*) token only; a secret sk.* token must never be bundled.
  EXPO_PUBLIC_MAPBOX_TOKEN: required(z.string().startsWith('pk.')),
  // Optional (step 27): each feature stays off until its value is set.
  // Google sign-in: the OAuth *Web* client id (its id token is what Supabase verifies); iOS also needs its iOS client.
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: optional(z.string().endsWith('.apps.googleusercontent.com')),
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: optional(z.string().endsWith('.apps.googleusercontent.com')),
  // Sign in with Apple (iOS only): also adds the entitlement, which a free Apple ID can't sign, so it's opt-in.
  EXPO_PUBLIC_APPLE_SIGN_IN: optional(z.literal('on')),
  // iPhone push through APNs (paid Apple account + APNs key). Unset: the phone shows the bell's rows itself (step 53).
  EXPO_PUBLIC_IOS_PUSH: optional(z.literal('apns')),
  // Crash reports. A Sentry DSN is public by design (it can only send events).
  EXPO_PUBLIC_SENTRY_DSN: optional(z.url()),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/** Validates env and throws with the offending variable names only, never their values. */
export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid app env: ${names.join(', ')}. See apps/mobile/.env.example.`);
  }
  return result.data;
}

/**
 * For the EAS CLI's own reads of app.config.ts (linking, env, update setup): it runs without .env and bundles
 * nothing, so missing values are fine there. A value that is set must still be valid.
 */
export function parsePublicEnvLoosely(
  source: Record<string, string | undefined>,
): Partial<PublicEnv> {
  const result = publicEnvSchema.partial().safeParse(source);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid app env: ${names.join(', ')}. See apps/mobile/.env.example.`);
  }
  return result.data;
}
