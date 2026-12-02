import {
  activityTypeSchema,
  routeInputSchema,
  routeNameSchema,
  routePathSchema,
  type ActivityType,
  type RouteInput,
  type RoutePosition,
} from '@qabza/shared';
import { z } from 'zod';

import { multiLineStringSchema, toLines } from '@/features/map/geoJson';
import type { LatLng } from '@/features/map/types';
import type { Strings } from '@/i18n/strings/en';
import type { QabzaClient } from '@/lib/supabase';

// Planned routes (public.routes, owner-only): my_routes / save_route / rename_route / delete, and the projected
// capture of a line being drawn (project_route_capture, no writes). Plain functions that take the client, so the
// integration test runs them against the local stack.

export interface SavedRoute {
  id: string;
  name: string;
  activityType: ActivityType;
  snapped: boolean;
  distanceM: number;
  loopClosed: boolean;
  createdAtMs: number;
  /** The line, privacy zones cut out (so it may be several pieces). */
  lines: LatLng[][];
}

/** What the line would capture if done now, split by today's owners (areas in m²). */
export interface RouteProjection {
  distanceM: number;
  coveredM2: number;
  newM2: number;
  takenM2: number;
  mineM2: number;
  loopAreaM2: number;
  loopClosed: boolean;
}

const area = z.number().nonnegative();

const routeRow = z.object({
  id: z.string(),
  name: z.string(),
  activity_type: activityTypeSchema,
  snapped: z.boolean(),
  distance_m: area,
  loop_closed: z.boolean(),
  created_at: z.string(),
  path: multiLineStringSchema,
});

/** Parses my_routes rows; malformed rows are dropped (and counted in the log). */
export function parseRouteRows(rows: unknown): SavedRoute[] {
  if (!Array.isArray(rows)) return [];
  const routes: SavedRoute[] = [];
  let dropped = 0;
  for (const row of rows) {
    const parsed = routeRow.safeParse(row);
    const createdAtMs = parsed.success ? Date.parse(parsed.data.created_at) : Number.NaN;
    if (!parsed.success || Number.isNaN(createdAtMs)) {
      dropped += 1;
      continue;
    }
    const r = parsed.data;
    routes.push({
      id: r.id,
      name: r.name,
      activityType: r.activity_type,
      snapped: r.snapped,
      distanceM: r.distance_m,
      loopClosed: r.loop_closed,
      createdAtMs,
      lines: toLines(r.path),
    });
  }
  if (dropped > 0) console.warn('Dropped malformed route rows', dropped);
  return routes;
}

export async function fetchMyRoutes(client: QabzaClient): Promise<SavedRoute[]> {
  const { data, error } = await client.rpc('my_routes');
  if (error) throw error;
  return parseRouteRows(data);
}

/** Saves a route; the server measures it, flags a loop and cuts privacy zones out. Returns its id. */
export async function saveRoute(client: QabzaClient, input: RouteInput): Promise<string> {
  const route = routeInputSchema.parse(input);
  const { data, error } = await client.rpc('save_route', {
    name: route.name,
    activity_type: route.activityType,
    snapped: route.snapped,
    path: route.path,
  });
  if (error) throw error;
  return z.string().parse(data);
}

export async function renameRoute(
  client: QabzaClient,
  routeId: string,
  name: string,
): Promise<string> {
  const clean = routeNameSchema.parse(name);
  const { data, error } = await client.rpc('rename_route', { route_id: routeId, new_name: clean });
  if (error) throw error;
  return z.string().parse(data);
}

export async function deleteRoute(client: QabzaClient, routeId: string): Promise<void> {
  const { error } = await client.from('routes').delete().eq('id', routeId);
  if (error) throw error;
}

const projectionRow = z.object({
  distance_m: area,
  covered_m2: area,
  new_m2: area,
  taken_m2: area,
  mine_m2: area,
  loop_area_m2: area,
  loop_closed: z.boolean(),
});

export function parseProjection(rows: unknown): RouteProjection | null {
  const parsed = z.array(projectionRow).min(1).safeParse(rows);
  const row = parsed.success ? parsed.data[0] : undefined;
  if (!row) return null;
  return {
    distanceM: row.distance_m,
    coveredM2: row.covered_m2,
    newM2: row.new_m2,
    takenM2: row.taken_m2,
    mineM2: row.mine_m2,
    loopAreaM2: row.loop_area_m2,
    loopClosed: row.loop_closed,
  };
}

/** What the line would capture against today's ownership. The server runs the real corridor + loop maths. */
export async function projectRouteCapture(
  client: QabzaClient,
  path: RoutePosition[],
  activityType: ActivityType,
): Promise<RouteProjection> {
  const line = routePathSchema.parse(path);
  const { data, error } = await client.rpc('project_route_capture', {
    path: line,
    activity_type: activityType,
  });
  if (error) throw error;
  const projection = parseProjection(data);
  if (!projection) throw new Error('Malformed projection');
  return projection;
}

type RouteErrorKey = keyof Strings['routes']['errors'];

/** A message for a failed save, in the player's language (never the raw server text). */
export function routeErrorMessage(error: unknown, t: Strings): string {
  const field = (name: string): unknown =>
    typeof error === 'object' && error !== null && name in error
      ? (error as Record<string, unknown>)[name]
      : undefined;
  const code = field('code');
  let key: RouteErrorKey = 'fallback';
  if (code === '23514') key = 'tooMany';
  else if (code === '22023') key = field('hint') === 'privacy_zones' ? 'inZones' : 'invalid';
  return t.routes.errors[key];
}
