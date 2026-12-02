import { activityTypeSchema, type ActivityType } from '@qabza/shared';
import { z } from 'zod';

import type { Strings } from '@/i18n/strings/en';
import type { QabzaClient } from '@/lib/supabase';

// The Social feed (public.feed): recent finished, unflagged activities of the player, their friends and, under
// "Everyone", of players who chose to show in the public feed. A row is a name, picture, type, the activity's name,
// its day, distance, moving time and the land it claimed: never a route, place, time of day, note or id.

export const feedScopes = ['friends', 'everyone'] as const;
export type FeedScope = (typeof feedScopes)[number];

export const feedPeriods = ['today', 'week', 'month', 'all'] as const;
export type FeedPeriod = (typeof feedPeriods)[number];

/** Rows per page and the deepest offset the server accepts (private.feed_config). */
export const feedPageSize = 30;
export const feedMaxOffset = 600;
/** Longest search text the server accepts. */
export const feedQueryMaxLength = 60;

export interface FeedEntry {
  /** Opaque and stable per activity: the list key, never sent back. */
  key: string;
  displayName: string;
  avatarPath: string | null;
  isMe: boolean;
  isFriend: boolean;
  type: ActivityType;
  activityName: string | null;
  /** The day it ended, `YYYY-MM-DD`, in the game's time zone. */
  endedOn: string;
  distanceM: number;
  movingS: number;
  claimedM2: number;
}

export interface FeedRequest {
  scope: FeedScope;
  period: FeedPeriod;
  query: string;
  offset: number;
}

const feedRow = z.object({
  entry_key: z.string().min(1),
  display_name: z.string().min(1),
  avatar_path: z.string().min(1).nullable(),
  is_me: z.boolean(),
  is_friend: z.boolean(),
  activity_type: activityTypeSchema,
  activity_name: z.string().min(1).nullable(),
  ended_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  distance_m: z.number().nonnegative(),
  moving_s: z.number().int().nonnegative(),
  claimed_m2: z.number().nonnegative(),
});

/** Parses feed rows (newest first); malformed rows are dropped. */
export function parseFeed(data: unknown): FeedEntry[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = feedRow.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      {
        key: r.entry_key,
        displayName: r.display_name,
        avatarPath: r.avatar_path,
        isMe: r.is_me,
        isFriend: r.is_friend,
        type: r.activity_type,
        activityName: r.activity_name,
        endedOn: r.ended_on,
        distanceM: r.distance_m,
        movingS: r.moving_s,
        claimedM2: r.claimed_m2,
      },
    ];
  });
}

/**
 * Adds a page under the rows already loaded. Offsets shift when someone finishes an activity between two pages, so a
 * row can come twice: the first copy stays.
 */
export function appendFeedPage(
  loaded: readonly FeedEntry[],
  page: readonly FeedEntry[],
): FeedEntry[] {
  const seen = new Set(loaded.map((entry) => entry.key));
  return [...loaded, ...page.filter((entry) => !seen.has(entry.key))];
}

/** Where the next page starts, or null when the last page was short or the server's paging depth is reached. */
export function nextFeedOffset(offset: number, pageLength: number): number | null {
  const next = offset + feedPageSize;
  return pageLength < feedPageSize || next > feedMaxOffset ? null : next;
}

/** "Today", "Yesterday", "Mon 3 Nov" or "3 Nov 2025" for a `YYYY-MM-DD` day, relative to the phone's today. */
export function formatFeedDay(endedOn: string, nowMs: number, dates: Strings['dates']): string {
  const [year = 0, month = 1, date = 1] = endedOn.split('-').map(Number);
  const day = new Date(year, month - 1, date);
  const now = new Date(nowMs);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysAgo = Math.round((today.getTime() - day.getTime()) / 86_400_000);
  if (daysAgo === 0) return dates.todayDay;
  if (daysAgo === 1) return dates.yesterdayDay;
  const monthName = dates.months[day.getMonth()] ?? '';
  if (day.getFullYear() === now.getFullYear()) {
    return dates.thisYearDay(dates.days[day.getDay()] ?? '', String(date), monthName);
  }
  return dates.otherYear(String(date), monthName, String(year));
}

export async function fetchFeed(client: QabzaClient, request: FeedRequest): Promise<FeedEntry[]> {
  const query = request.query.trim().slice(0, feedQueryMaxLength);
  const { data, error } = await client.rpc('feed', {
    p_scope: request.scope,
    p_period: request.period,
    p_offset: request.offset,
    ...(query === '' ? {} : { p_query: query }),
  });
  if (error) throw error;
  return parseFeed(data);
}

/** Whether the player shows under "Everyone" (no row yet = off). */
export async function fetchFeedPublic(client: QabzaClient): Promise<boolean> {
  const { data, error } = await client.from('feed_settings').select('public').maybeSingle();
  if (error) throw error;
  return data?.public ?? false;
}

export async function setFeedPublic(client: QabzaClient, isPublic: boolean): Promise<void> {
  const { error } = await client.rpc('set_feed_public', { p_public: isPublic });
  if (error) throw error;
}
