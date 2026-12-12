import { z } from 'zod';

import { toSkinId } from '@/features/map/skins';
import { readOwnCache, writeOwnCache } from '@/lib/ownCache';

import type { Territory } from './territoryApi';

// The phone's copy of the player's own territory shapes (from the last fetch that had some), drawn until the server
// answers, so the map shows the player's land on an offline launch. Other players' shapes are never kept.

/** Larger copies aren't kept: AsyncStorage rows are read whole, and a huge one would slow every launch. */
export const maxCachedTerritoryChars = 400_000;

const positionSchema = z.array(z.number()).min(2);
const territorySchema = z.object({
  key: z.string(),
  isMine: z.literal(true),
  ownerName: z.string().nullable(),
  totalAreaM2: z.number(),
  coordinates: z.array(z.array(z.array(positionSchema))),
  skin: z.unknown().transform(toSkinId),
});

export function readCachedTerritory(userId: string): Promise<Territory[] | null> {
  return readOwnCache('territory', userId, z.array(territorySchema));
}

/** Keeps the player's own shapes from a fetch; a fetch with none (or too big a copy) leaves the last copy. */
export async function cacheOwnTerritory(userId: string, territories: Territory[]): Promise<void> {
  const mine = territories.filter((territory) => territory.isMine);
  if (mine.length === 0) return;
  if (JSON.stringify(mine).length > maxCachedTerritoryChars) return;
  await writeOwnCache('territory', userId, mine);
}
