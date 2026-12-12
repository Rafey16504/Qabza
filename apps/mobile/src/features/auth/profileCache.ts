import { z } from 'zod';

import { readOwnCache, writeOwnCache } from '@/lib/ownCache';

import type { Profile } from './api';

// The last profile this phone loaded, so a launch without internet opens the app instead of "account error".

const profileSchema = z.object({ id: z.string(), displayName: z.string().nullable() });

export function readCachedProfile(userId: string): Promise<Profile | null> {
  return readOwnCache('profile', userId, profileSchema);
}

export function cacheProfile(profile: Profile): Promise<void> {
  return writeOwnCache('profile', profile.id, profile);
}

/**
 * The server answered that this account has no profile row (PostgREST "no rows" for `.single()`): a real account
 * problem a cached copy must not hide. Anything else (no network, timeout, server down) is a reason to use the copy.
 */
export function isMissingProfile(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'code' in error && error.code === 'PGRST116'
  );
}
