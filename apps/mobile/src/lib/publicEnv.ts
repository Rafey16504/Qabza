import { z } from 'zod';

// Blank lines in .env arrive as '', which should mean "not set" rather than an invalid value.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
const required = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);

// Only EXPO_PUBLIC_* names: everything here is bundled into the app and is public.
// Mapbox becomes required in step 5.
export const publicEnvSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: required(z.url()),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: required(z.string().min(1)),
  EXPO_PUBLIC_MAPBOX_TOKEN: optional(z.string().startsWith('pk.')),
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
