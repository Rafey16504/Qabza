import { parsePublicEnv, type PublicEnv } from './publicEnv';

// Metro inlines process.env.EXPO_PUBLIC_* only when accessed by literal name, so list each one.
export const env: PublicEnv = parsePublicEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  EXPO_PUBLIC_MAPBOX_TOKEN: process.env.EXPO_PUBLIC_MAPBOX_TOKEN,
});
