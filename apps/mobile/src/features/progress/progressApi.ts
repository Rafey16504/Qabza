import { z } from 'zod';

import type { QabzaClient } from '@/lib/supabase';

// The player's progress, all computed on the server (public.my_progress, public.my_rivals): XP, level, streak, area
// held and bests, onboarding challenges, and rivals by name. Plain functions that take the client.

export interface Progress {
  xp: number;
  level: number;
  /** Total XP where the current level started and where the next one starts. */
  levelXp: number;
  nextLevelXp: number;
  /** Consecutive active days up to today or yesterday (0 = no running streak). */
  streakDays: number;
  /** What the streak adds to XP today, in percent. */
  streakBonusPct: number;
  areaHeldM2: number;
  bestAreaHeldM2: number;
  bestClaimM2: number;
  bestLoopM2: number;
  challenges: Record<ChallengeId, boolean>;
}

export const challengeIds = ['firstLoop', 'privacyZone', 'profilePicture', 'plannedRoute'] as const;
export type ChallengeId = (typeof challengeIds)[number];

export type RivalDirection = 'tookFrom' | 'tookYours';

export interface Rival {
  direction: RivalDirection;
  /** 1 = most area, within its direction (names aren't unique and no ids are sent, so this is the row key). */
  rank: number;
  displayName: string;
  areaM2: number;
}

const count = z.number().int().nonnegative();
const area = z.number().nonnegative();

const progressRow = z.object({
  xp: count,
  level: z.number().int().positive(),
  level_xp: count,
  next_level_xp: count,
  streak_days: count,
  streak_bonus_pct: count,
  area_held_m2: area,
  best_area_held_m2: area,
  best_claim_m2: area,
  best_loop_m2: area,
  first_loop_done: z.boolean(),
  privacy_zone_done: z.boolean(),
  profile_picture_done: z.boolean(),
  planned_route_done: z.boolean(),
});

/** Parses my_progress's single row; throws (ZodError) on anything else, so the screen shows its load error. */
export function parseProgress(data: unknown): Progress {
  const r = progressRow.parse(Array.isArray(data) ? data[0] : undefined);
  return {
    xp: r.xp,
    level: r.level,
    levelXp: r.level_xp,
    nextLevelXp: r.next_level_xp,
    streakDays: r.streak_days,
    streakBonusPct: r.streak_bonus_pct,
    areaHeldM2: r.area_held_m2,
    bestAreaHeldM2: r.best_area_held_m2,
    bestClaimM2: r.best_claim_m2,
    bestLoopM2: r.best_loop_m2,
    challenges: {
      firstLoop: r.first_loop_done,
      privacyZone: r.privacy_zone_done,
      profilePicture: r.profile_picture_done,
      plannedRoute: r.planned_route_done,
    },
  };
}

const rivalRow = z.object({
  direction: z.enum(['took_from', 'took_yours']),
  display_name: z.string().min(1),
  area_m2: area,
});

/** Parses my_rivals (ordered by direction, then most area); malformed rows or unknown directions are dropped. */
export function parseRivals(data: unknown): Rival[] {
  if (!Array.isArray(data)) return [];
  const ranks: Record<RivalDirection, number> = { tookFrom: 0, tookYours: 0 };
  return data.flatMap((row) => {
    const parsed = rivalRow.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    const direction: RivalDirection = r.direction === 'took_from' ? 'tookFrom' : 'tookYours';
    ranks[direction] += 1;
    return [{ direction, rank: ranks[direction], displayName: r.display_name, areaM2: r.area_m2 }];
  });
}

export async function fetchProgress(client: QabzaClient): Promise<Progress> {
  const { data, error } = await client.rpc('my_progress');
  if (error) throw error;
  return parseProgress(data);
}

export async function fetchRivals(client: QabzaClient): Promise<Rival[]> {
  const { data, error } = await client.rpc('my_rivals');
  if (error) throw error;
  return parseRivals(data);
}

/** How far through the current level the player is, 0–1 (the XP bar). */
export function levelFraction(progress: Pick<Progress, 'xp' | 'levelXp' | 'nextLevelXp'>): number {
  const span = progress.nextLevelXp - progress.levelXp;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, (progress.xp - progress.levelXp) / span));
}
