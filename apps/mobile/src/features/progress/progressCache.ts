import { z } from 'zod';

import { readOwnCache, writeOwnCache } from '@/lib/ownCache';

import type { Progress } from './progressApi';

// The phone's copy of the player's level, XP, streak and bests, shown until the server answers (offline launch).
// Rivals are other players, so they are never kept.

const progressSchema = z.object({
  xp: z.number(),
  level: z.number(),
  levelXp: z.number(),
  nextLevelXp: z.number(),
  streakDays: z.number(),
  streakBonusPct: z.number(),
  areaHeldM2: z.number(),
  bestAreaHeldM2: z.number(),
  bestClaimM2: z.number(),
  bestLoopM2: z.number(),
  challenges: z.object({
    firstLoop: z.boolean(),
    privacyZone: z.boolean(),
    profilePicture: z.boolean(),
    plannedRoute: z.boolean(),
  }),
});

export function readCachedProgress(userId: string): Promise<Progress | null> {
  return readOwnCache('progress', userId, progressSchema);
}

export function cacheProgress(userId: string, progress: Progress): Promise<void> {
  return writeOwnCache('progress', userId, progress);
}
