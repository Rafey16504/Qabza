import { z } from 'zod';

import type { Language } from '@/i18n/language';
import type { QabzaClient } from '@/lib/supabase';

// Leaderboards (public.leaderboard, public.leaderboard_regions): players by area gained this week or season, or held now, for
// everyone or the player's friends, everywhere or inside one place; and the places ranked by their players' land.
// All numbers come from the server.

export const boards = ['week', 'season', 'held'] as const;
/** Land gained since Monday, gained this season (calendar month), or held now. */
export type Board = (typeof boards)[number];

/** A board from a route param; anything else is the weekly board. */
export function toBoard(value: unknown): Board {
  return typeof value === 'string' && (boards as readonly string[]).includes(value)
    ? (value as Board)
    : 'week';
}
export type Scope = 'all' | 'friends';

export interface LeaderboardEntry {
  /** 1-based position in the list (unique: the row key). */
  place: number;
  /** Shared by players with the same area. */
  rank: number;
  displayName: string;
  avatarPath: string | null;
  areaM2: number;
  isMe: boolean;
}

export type PlaceKind = 'country' | 'city';

export interface Place {
  id: string;
  kind: PlaceKind;
  /** Names come with the place from the server, in both languages. */
  name: Record<Language, string>;
  /** Within its kind. */
  rank: number;
  areaM2: number;
  players: number;
}

const entryRow = z.object({
  place: z.number().int().positive(),
  rank: z.number().int().positive(),
  display_name: z.string().min(1),
  avatar_path: z.string().min(1).nullable(),
  area_m2: z.number().nonnegative(),
  is_me: z.boolean(),
});

/** Parses leaderboard rows (ordered by place); malformed rows are dropped. */
export function parseLeaderboard(data: unknown): LeaderboardEntry[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = entryRow.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      {
        place: r.place,
        rank: r.rank,
        displayName: r.display_name,
        avatarPath: r.avatar_path,
        areaM2: r.area_m2,
        isMe: r.is_me,
      },
    ];
  });
}

const placeRow = z.object({
  region_id: z.string().min(1),
  kind: z.enum(['country', 'city']),
  name_en: z.string().min(1),
  name_ur: z.string().min(1),
  rank: z.number().int().positive(),
  area_m2: z.number().nonnegative(),
  players: z.number().int().nonnegative(),
});

/** Parses leaderboard_regions; malformed rows or unknown kinds are dropped. */
export function parsePlaces(data: unknown): Place[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = placeRow.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      {
        id: r.region_id,
        kind: r.kind,
        name: { en: r.name_en, ur: r.name_ur },
        rank: r.rank,
        areaM2: r.area_m2,
        players: r.players,
      },
    ];
  });
}

/** True when the player's own row sits below the top rows (it is shown after a gap). */
export function isDetachedRow(entries: readonly LeaderboardEntry[], index: number): boolean {
  const entry = entries[index];
  const previous = entries[index - 1];
  return entry !== undefined && previous !== undefined && entry.place > previous.place + 1;
}

export async function fetchLeaderboard(
  client: QabzaClient,
  board: Board,
  scope: Scope,
  placeId: string | null = null,
): Promise<LeaderboardEntry[]> {
  const { data, error } = await client.rpc('leaderboard', {
    p_board: board,
    p_scope: scope,
    ...(placeId ? { p_region: placeId } : {}),
  });
  if (error) throw error;
  return parseLeaderboard(data);
}

export async function fetchPlaces(client: QabzaClient, board: Board): Promise<Place[]> {
  const { data, error } = await client.rpc('leaderboard_regions', { p_board: board });
  if (error) throw error;
  return parsePlaces(data);
}
