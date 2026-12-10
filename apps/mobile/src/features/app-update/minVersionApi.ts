import type { QabzaClient } from '@/lib/supabase';

import { minVersionSchema, type AppPlatform, type MinVersion } from './updateCheck';

/**
 * The lowest version this platform may run, through `public.app_min_version` (callable signed out). Null when the
 * server has no row or sends something malformed; a network or server error throws. Either way the caller fails open.
 */
export async function fetchMinVersion(
  client: QabzaClient,
  platform: AppPlatform,
): Promise<MinVersion | null> {
  const { data, error } = await client.rpc('app_min_version', { platform }).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const parsed = minVersionSchema.safeParse({
    minVersion: data.min_version,
    storeUrl: data.store_url,
  });
  return parsed.success ? parsed.data : null;
}
