import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import { logCode } from './logCode';
import { readPreference, writePreference } from './preferences';

// The player's own server data kept on this phone between launches, so the app opens and shows it offline (step 36):
// profile, own territory, activity list, progress. One entry per name under `qabza.cache.<name>`, tagged with the
// player's id so another account on the same phone never sees it; cleared on sign out / account deletion. Nothing
// about other players is cached (boards, feed and inbox show an offline state instead).

export type OwnCacheName = 'profile' | 'profileStats' | 'activities' | 'progress' | 'territory';

const cacheNames: readonly OwnCacheName[] = [
  'profile',
  'profileStats',
  'activities',
  'progress',
  'territory',
];

function cacheKey(name: OwnCacheName): string {
  return `qabza.cache.${name}`;
}

/** The cached value for this player, or null when there is none (or it belongs to someone else, or is malformed). */
export async function readOwnCache<T>(
  name: OwnCacheName,
  userId: string,
  schema: z.ZodType<T>,
): Promise<T | null> {
  const entry = await readPreference(
    cacheKey(name),
    z.object({ userId: z.string(), value: schema }).nullable(),
    null,
  );
  return entry?.userId === userId ? entry.value : null;
}

export async function writeOwnCache(
  name: OwnCacheName,
  userId: string,
  value: unknown,
): Promise<void> {
  await writePreference(cacheKey(name), { userId, value });
}

/** Drops one copy (e.g. territory after a privacy zone removed some of it), so it can't show what is gone. */
export async function clearOwnCache(name: OwnCacheName): Promise<void> {
  try {
    await AsyncStorage.removeItem(cacheKey(name));
  } catch (caught) {
    logCode('Clearing the offline copy failed', caught);
  }
}

/** Sign out / account deletion: nothing of the player's stays on the phone. */
export async function clearOwnCaches(): Promise<void> {
  try {
    await AsyncStorage.multiRemove(cacheNames.map(cacheKey));
  } catch (caught) {
    logCode('Clearing the offline copy failed', caught);
  }
}
