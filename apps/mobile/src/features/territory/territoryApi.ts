import { REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js';
import { z } from 'zod';

import { toSkinId } from '@/features/map/skins';
import type { MapTerritory, MapViewport } from '@/features/map/types';
import type { QabzaClient } from '@/lib/supabase';

// Territory shapes from public.territories_in_view, and a signal when one of the player's own captures finishes.
// Plain functions that take the client, so the integration test runs them against the local stack.

/** One owner's territory in the viewport: shapes, name, total area and skin. Never cells, trails or timestamps. */
export interface Territory extends MapTerritory {
  /** Null until the owner finishes onboarding. */
  ownerName: string | null;
  /** Everything the owner holds, not just what's in view. */
  totalAreaM2: number;
}

const positionSchema = z.array(z.number()).min(2);
const rowSchema = z.object({
  is_mine: z.boolean(),
  display_name: z.string().nullable(),
  total_area_m2: z.number().nonnegative(),
  geojson: z.object({
    type: z.literal('MultiPolygon'),
    coordinates: z.array(z.array(z.array(positionSchema))),
  }),
  // Unknown or missing skins draw plain (toSkinId), never drop the territory.
  skin: z.unknown().optional(),
});

/** Parses RPC rows; rows that don't match are dropped (and counted in the log), never drawn half-formed. */
export function parseTerritoryRows(rows: unknown): Territory[] {
  if (!Array.isArray(rows)) return [];
  const territories: Territory[] = [];
  let dropped = 0;
  rows.forEach((row: unknown, index) => {
    const parsed = rowSchema.safeParse(row);
    if (!parsed.success) {
      dropped += 1;
      return;
    }
    territories.push({
      key: String(index),
      isMine: parsed.data.is_mine,
      ownerName: parsed.data.display_name,
      totalAreaM2: parsed.data.total_area_m2,
      coordinates: parsed.data.geojson.coordinates,
      skin: toSkinId(parsed.data.skin),
    });
  });
  if (dropped > 0) console.warn('Dropped malformed territory rows', dropped);
  return territories;
}

/** Territory in the viewport. The server returns nothing for a viewport wider than its limit (zoom in). */
export async function fetchTerritories(
  client: QabzaClient,
  viewport: MapViewport,
  signal?: AbortSignal,
): Promise<Territory[]> {
  let request = client.rpc('territories_in_view', {
    west: viewport.west,
    south: viewport.south,
    east: viewport.east,
    north: viewport.north,
    zoom: viewport.zoom,
  });
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;
  if (error) throw error;
  return parseTerritoryRows(data);
}

const doneRowSchema = z.object({ status: z.literal('done') });

// supabase-js returns the existing channel for a topic it already has, and adding callbacks to a subscribed channel
// throws: each watcher (the Map tab and an activity's map can both be mounted) gets its own topic.
let watcherCount = 0;

/**
 * Calls onCaptured whenever one of the player's activities finishes capture (public.capture_results is owner-read,
 * so Realtime only delivers their rows). onSubscribed: the channel is live. Returns the unsubscribe function.
 */
export function watchOwnCaptures(
  client: QabzaClient,
  ownerId: string,
  onCaptured: () => void,
  onError: (error: unknown) => void,
  onSubscribed: () => void,
): () => void {
  const channel = client
    .channel(`own-captures:${ownerId}:${String(++watcherCount)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'capture_results', filter: `owner_id=eq.${ownerId}` },
      (payload) => {
        if (doneRowSchema.safeParse(payload.new).success) onCaptured();
      },
    )
    .subscribe((status, error) => {
      if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) onSubscribed();
      else if (
        status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR ||
        status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT
      ) {
        onError(error ?? new Error(status));
      }
    });
  return () => {
    void client.removeChannel(channel);
  };
}
