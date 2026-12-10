import { activityNameSchema, activityTypeSchema, type ActivityType } from '@qabza/shared';
import { z } from 'zod';

import { activityFlagsSchema, type ActivityFlag } from '@/features/activity/activityFlags';
import { multiLineStringSchema, toLines } from '@/features/map/geoJson';
import type { LatLng } from '@/features/map/types';
import type { QabzaClient } from '@/lib/supabase';

// The player's own history and totals (public.my_activities / my_activity / my_stats, owner-only on the server).
// Plain functions that take the client, so the integration test runs them against the local stack.

export type ServerActivityStatus = 'pending' | 'processing' | 'done' | 'rejected' | 'failed';

export interface ActivitySummaryRow {
  id: string;
  type: ActivityType;
  status: ServerActivityStatus;
  startedAtMs: number;
  /** Fix time inside segments: pauses don't count. */
  movingS: number;
  distanceM: number;
  /** Area that became the player's (unclaimed + taken), or null until capture is done. */
  claimedM2: number | null;
  /** Anti-cheat reasons parts of the activity earned nothing. */
  flags: ActivityFlag[];
  /** The player's name for it (null for activities saved before names existed). */
  name: string | null;
}

export interface ActivityDetail extends ActivitySummaryRow {
  /** The private note written when saving it. */
  note: string | null;
  /** Steps the phone counted (step 48); null for rides, imports, older activities and phones without a count. */
  steps: number | null;
  /** Null until capture is done. */
  capture: {
    coveredM2: number;
    newM2: number;
    takenM2: number;
    tooLateM2: number;
    loopAreaM2: number;
  } | null;
  /**
   * The simplified route, one line per recorded segment (a pause or a privacy zone is never bridged).
   * Empty when no route is stored (privacy zones hid all of it).
   */
  segments: LatLng[][];
}

export interface ProfileStats {
  areaHeldM2: number;
  activityCount: number;
  distanceM: number;
  /** Lifetime steps over every activity that has a count (step 48). */
  steps: number;
}

/** Where the next page starts: the last row seen. */
export interface PageCursor {
  startedAt: string;
  id: string;
}

export const historyPageSize = 30;

/** What the Activities list is narrowed to (all optional; the server applies them, keyset paging still works). */
export interface ActivityFilter {
  /** Part of the name, any case; blank = any. */
  search: string;
  type: ActivityType | null;
  /** Started at or after (ms). */
  startedFromMs: number | null;
  /** Started before (ms). */
  startedBeforeMs: number | null;
}

export const noActivityFilter: ActivityFilter = {
  search: '',
  type: null,
  startedFromMs: null,
  startedBeforeMs: null,
};

/** The RPC arguments for a filter; unset parts are left out (the server treats them as "any"). */
export function filterArgs(filter: ActivityFilter): {
  search?: string;
  activity_type?: ActivityType;
  started_from?: string;
  started_before?: string;
} {
  const search = filter.search.trim();
  return {
    ...(search ? { search } : {}),
    ...(filter.type ? { activity_type: filter.type } : {}),
    ...(filter.startedFromMs === null
      ? {}
      : { started_from: new Date(filter.startedFromMs).toISOString() }),
    ...(filter.startedBeforeMs === null
      ? {}
      : { started_before: new Date(filter.startedBeforeMs).toISOString() }),
  };
}

const statusSchema = z.enum(['pending', 'processing', 'done', 'rejected', 'failed']);
const area = z.number().nonnegative();
const baseRow = z.object({
  id: z.string(),
  type: activityTypeSchema,
  status: statusSchema,
  started_at: z.string(),
  distance_m: z.number().nonnegative(),
  moving_s: z.number().nonnegative(),
  new_m2: area.nullable(),
  taken_m2: area.nullable(),
  flags: activityFlagsSchema,
  name: z.string().nullish(),
});

function toSummary(row: z.infer<typeof baseRow>): ActivitySummaryRow {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    startedAtMs: Date.parse(row.started_at),
    movingS: row.moving_s,
    distanceM: row.distance_m,
    claimedM2: row.new_m2 === null || row.taken_m2 === null ? null : row.new_m2 + row.taken_m2,
    flags: row.flags,
    name: row.name ?? null,
  };
}

/** Parses a page; malformed rows are dropped (and counted in the log), never shown half-formed. */
export function parseActivityRows(rows: unknown): {
  activities: ActivitySummaryRow[];
  cursor: PageCursor | null;
} {
  if (!Array.isArray(rows)) return { activities: [], cursor: null };
  const activities: ActivitySummaryRow[] = [];
  let cursor: PageCursor | null = null;
  let dropped = 0;
  for (const row of rows) {
    const parsed = baseRow.safeParse(row);
    if (!parsed.success) {
      dropped += 1;
      continue;
    }
    activities.push(toSummary(parsed.data));
    cursor = { startedAt: parsed.data.started_at, id: parsed.data.id };
  }
  if (dropped > 0) console.warn('Dropped malformed activity rows', dropped);
  return { activities, cursor };
}

const detailRow = baseRow.extend({
  covered_m2: area.nullable(),
  too_late_m2: area.nullable(),
  loop_area_m2: area.nullable(),
  note: z.string().nullish(),
  steps: z.number().int().nonnegative().nullish(),
  trail: multiLineStringSchema.nullable(),
});

export function parseActivityDetail(row: unknown): ActivityDetail | null {
  const parsed = detailRow.safeParse(row);
  if (!parsed.success) return null;
  const d = parsed.data;
  const captured =
    d.covered_m2 !== null && d.new_m2 !== null && d.taken_m2 !== null && d.too_late_m2 !== null;
  return {
    ...toSummary(d),
    note: d.note ?? null,
    steps: d.steps ?? null,
    capture: captured
      ? {
          coveredM2: d.covered_m2 ?? 0,
          newM2: d.new_m2 ?? 0,
          takenM2: d.taken_m2 ?? 0,
          tooLateM2: d.too_late_m2 ?? 0,
          loopAreaM2: d.loop_area_m2 ?? 0,
        }
      : null,
    segments: toLines(d.trail),
  };
}

/** A page of the player's activities, newest first; pass the previous page's cursor for the next one. */
export async function fetchActivityPage(
  client: QabzaClient,
  after: PageCursor | null,
  {
    filter = noActivityFilter,
    pageSize = historyPageSize,
  }: { filter?: ActivityFilter; pageSize?: number } = {},
): Promise<{ activities: ActivitySummaryRow[]; cursor: PageCursor | null; done: boolean }> {
  const { data, error } = await client.rpc('my_activities', {
    page_size: pageSize,
    ...filterArgs(filter),
    ...(after ? { before_started_at: after.startedAt, before_id: after.id } : {}),
  });
  if (error) throw error;
  const rowCount = Array.isArray(data) ? data.length : 0;
  const page = parseActivityRows(data);
  return { ...page, cursor: page.cursor ?? after, done: rowCount < pageSize };
}

/** One of the player's activities with its trail, or null if it isn't theirs (or doesn't exist). */
export async function fetchActivityDetail(
  client: QabzaClient,
  activityId: string,
): Promise<ActivityDetail | null> {
  const { data, error } = await client.rpc('my_activity', { activity_id: activityId });
  if (error) throw error;
  const row: unknown = Array.isArray(data) ? data[0] : undefined;
  return row === undefined ? null : parseActivityDetail(row);
}

const statsRow = z.object({
  area_held_m2: z.number().nonnegative(),
  activity_count: z.number().int().nonnegative(),
  distance_m: z.number().nonnegative(),
  steps: z.number().int().nonnegative(),
});

export async function fetchProfileStats(client: QabzaClient): Promise<ProfileStats> {
  const { data, error } = await client.rpc('my_stats');
  if (error) throw error;
  const row = statsRow.parse(Array.isArray(data) ? data[0] : undefined);
  return {
    areaHeldM2: row.area_held_m2,
    activityCount: row.activity_count,
    distanceM: row.distance_m,
    steps: row.steps,
  };
}

/**
 * Renames one of the player's activities and returns the stored (trimmed) name. Throws a ZodError for a name the
 * server would refuse, before any request; `P0002` = not theirs or gone.
 */
export async function renameActivity(
  client: QabzaClient,
  activityId: string,
  name: string,
): Promise<string> {
  const clean = activityNameSchema.parse(name);
  const { data, error } = await client.rpc('rename_activity', {
    activity_id: activityId,
    new_name: clean,
  });
  if (error) throw error;
  return z.string().parse(data);
}
