import { z } from 'zod';

import { isSkinId, type SkinId } from '@/features/map/skins';
import type { Language } from '@/i18n/language';
import type { QabzaClient } from '@/lib/supabase';

// Seasons, competitions, badges and territory skins (public.competitions, my_badges, my_skins, set_territory_skin).
// Everything is decided on the server; the app shows it. Rewards are badges and skins only: nothing to buy or win.

export type CompetitionKind = 'season' | 'city_week';

export interface Competition {
  kind: CompetitionKind;
  /** The city of a weekly competition; null for the season (everywhere). */
  placeId: string | null;
  placeName: Record<Language, string> | null;
  startsAt: Date;
  endsAt: Date;
  players: number;
  leaderName: string | null;
  leaderAreaM2: number | null;
  /** Null when the player hasn't gained land in it yet. */
  myRank: number | null;
  myAreaM2: number | null;
}

export const badgeIds = [
  'first_activity',
  'first_loop',
  'distance_50km',
  'distance_500km',
  'held_1ha',
  'held_25ha',
  'level_5',
  'level_10',
  'city_week_podium',
  'city_week_winner',
  'season_top',
  'season_winner',
] as const;
export type BadgeId = (typeof badgeIds)[number];

/** What a badge's progress and goal count, so they can be shown in the right unit. */
export type BadgeMeasure = 'count' | 'distance' | 'area' | 'level';

export const badgeMeasure: Record<BadgeId, BadgeMeasure> = {
  first_activity: 'count',
  first_loop: 'count',
  distance_50km: 'distance',
  distance_500km: 'distance',
  held_1ha: 'area',
  held_25ha: 'area',
  level_5: 'level',
  level_10: 'level',
  city_week_podium: 'count',
  city_week_winner: 'count',
  season_top: 'count',
  season_winner: 'count',
};

/** Placings can be earned again each season or week, so they show how many times. */
export const repeatableBadges: ReadonlySet<BadgeId> = new Set([
  'city_week_podium',
  'city_week_winner',
  'season_top',
  'season_winner',
]);

export interface Badge {
  id: BadgeId;
  earned: boolean;
  /** Toward the goal, capped at it. */
  progress: number;
  goal: number;
  times: number;
}

export interface Skin {
  id: SkinId;
  /** The badge that unlocks it; null for plain. */
  badgeId: BadgeId | null;
  unlocked: boolean;
  selected: boolean;
}

const competitionRow = z.object({
  kind: z.enum(['season', 'city_week']),
  region_id: z.string().min(1).nullable(),
  name_en: z.string().min(1).nullable(),
  name_ur: z.string().min(1).nullable(),
  starts_at: z.string(),
  ends_at: z.string(),
  players: z.number().int().nonnegative(),
  leader_name: z.string().min(1).nullable(),
  leader_area_m2: z.number().nonnegative().nullable(),
  my_rank: z.number().int().positive().nullable(),
  my_area_m2: z.number().nonnegative().nullable(),
});

function toDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Parses public.competitions (season first, then cities); malformed rows are dropped. */
export function parseCompetitions(data: unknown): Competition[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = competitionRow.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    const startsAt = toDate(r.starts_at);
    const endsAt = toDate(r.ends_at);
    if (!startsAt || !endsAt) return [];
    if (r.kind === 'city_week' && (!r.region_id || !r.name_en || !r.name_ur)) return [];
    return [
      {
        kind: r.kind,
        placeId: r.region_id,
        placeName: r.name_en && r.name_ur ? { en: r.name_en, ur: r.name_ur } : null,
        startsAt,
        endsAt,
        players: r.players,
        leaderName: r.leader_name,
        leaderAreaM2: r.leader_area_m2,
        myRank: r.my_rank,
        myAreaM2: r.my_area_m2,
      },
    ];
  });
}

const badgeRow = z.object({
  badge_id: z.enum(badgeIds),
  earned: z.boolean(),
  progress: z.number().nonnegative(),
  goal: z.number().positive(),
  times: z.number().int().nonnegative(),
});

/** Parses public.my_badges in server order; badges this app doesn't know yet are left out. */
export function parseBadges(data: unknown): Badge[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = badgeRow.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      { id: r.badge_id, earned: r.earned, progress: r.progress, goal: r.goal, times: r.times },
    ];
  });
}

const skinRow = z.object({
  skin_id: z.string(),
  badge_id: z.enum(badgeIds).nullable(),
  unlocked: z.boolean(),
  selected: z.boolean(),
});

/** Parses public.my_skins; skins without a pattern in this app are left out. */
export function parseSkins(data: unknown): Skin[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = skinRow.safeParse(row);
    if (!parsed.success || !isSkinId(parsed.data.skin_id)) return [];
    const r = parsed.data;
    return [
      { id: parsed.data.skin_id, badgeId: r.badge_id, unlocked: r.unlocked, selected: r.selected },
    ];
  });
}

/** The badge's goal as a fraction done, 0..1. */
export function badgeFraction(badge: Badge): number {
  if (badge.earned) return 1;
  return Math.min(1, Math.max(0, badge.progress / badge.goal));
}

export async function fetchCompetitions(client: QabzaClient): Promise<Competition[]> {
  const { data, error } = await client.rpc('competitions');
  if (error) throw error;
  return parseCompetitions(data);
}

export async function fetchBadges(client: QabzaClient): Promise<Badge[]> {
  const { data, error } = await client.rpc('my_badges');
  if (error) throw error;
  return parseBadges(data);
}

export async function fetchSkins(client: QabzaClient): Promise<Skin[]> {
  const { data, error } = await client.rpc('my_skins');
  if (error) throw error;
  return parseSkins(data);
}

/** False when the skin is still locked (the server checks the badge). */
export async function setTerritorySkin(client: QabzaClient, skin: SkinId): Promise<boolean> {
  const { data, error } = await client.rpc('set_territory_skin', { p_skin: skin });
  if (error) throw error;
  return data;
}
