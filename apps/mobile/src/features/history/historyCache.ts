import { activityTypeSchema } from '@qabza/shared';
import { z } from 'zod';

import { activityFlagsSchema } from '@/features/activity/activityFlags';
import { readOwnCache, writeOwnCache } from '@/lib/ownCache';

import type { ActivitySummaryRow, ProfileStats } from './historyApi';

// Phone copies of the player's activity list (the newest page, unfiltered) and their stats, shown before the server
// answers and when it can't (offline launch). Written after each successful load.

const rowSchema = z.object({
  id: z.string(),
  type: activityTypeSchema,
  status: z.enum(['pending', 'processing', 'done', 'rejected', 'failed']),
  startedAtMs: z.number(),
  movingS: z.number(),
  distanceM: z.number(),
  claimedM2: z.number().nullable(),
  flags: activityFlagsSchema,
  name: z.string().nullable(),
});

const statsSchema = z.object({
  areaHeldM2: z.number(),
  activityCount: z.number(),
  distanceM: z.number(),
  steps: z.number(),
});

export function readCachedActivities(userId: string): Promise<ActivitySummaryRow[] | null> {
  return readOwnCache('activities', userId, z.array(rowSchema));
}

export function cacheActivities(userId: string, rows: ActivitySummaryRow[]): Promise<void> {
  return writeOwnCache('activities', userId, rows);
}

export function readCachedProfileStats(userId: string): Promise<ProfileStats | null> {
  return readOwnCache('profileStats', userId, statsSchema);
}

export function cacheProfileStats(userId: string, stats: ProfileStats): Promise<void> {
  return writeOwnCache('profileStats', userId, stats);
}
