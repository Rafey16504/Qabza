import { privacyZoneInputSchema, type PrivacyZoneInput } from '@qabza/shared';
import { z } from 'zod';

import type { LatLng } from '@/features/map/types';
import type { QabzaClient } from '@/lib/supabase';

// Privacy zones (public.privacy_zones, owner-only) and the data export (public.export_my_data). Plain functions that
// take the client, so the integration test runs them against the local stack.

export interface PrivacyZone {
  id: string;
  label: string | null;
  center: LatLng;
  radiusM: number;
}

const zoneRow = z.object({
  id: z.string(),
  label: z.string().nullable(),
  lat: z.number(),
  lng: z.number(),
  radius_m: z.number().int().positive(),
});

/** Parses zone rows; malformed rows are dropped (and counted in the log). */
export function parseZoneRows(rows: unknown): PrivacyZone[] {
  if (!Array.isArray(rows)) return [];
  const zones: PrivacyZone[] = [];
  let dropped = 0;
  for (const row of rows) {
    const parsed = zoneRow.safeParse(row);
    if (!parsed.success) {
      dropped += 1;
      continue;
    }
    const { id, label, lat, lng, radius_m } = parsed.data;
    zones.push({ id, label, center: { latitude: lat, longitude: lng }, radiusM: radius_m });
  }
  if (dropped > 0) console.warn('Dropped malformed privacy zone rows', dropped);
  return zones;
}

export async function fetchZones(client: QabzaClient): Promise<PrivacyZone[]> {
  const { data, error } = await client
    .from('privacy_zones')
    .select('id, label, lat, lng, radius_m')
    .order('created_at');
  if (error) throw error;
  return parseZoneRows(data);
}

/** Adds a zone; the server also removes stored fixes and the player's territory inside it. Returns its id. */
export async function addZone(client: QabzaClient, input: PrivacyZoneInput): Promise<string> {
  const zone = privacyZoneInputSchema.parse(input);
  const { data, error } = await client.rpc('add_privacy_zone', {
    lat: zone.lat,
    lng: zone.lng,
    radius_m: zone.radiusM,
    ...(zone.label === null ? {} : { label: zone.label }),
  });
  if (error) throw error;
  return z.string().parse(data);
}

/** Deleting a zone doesn't bring back anything it removed. */
export async function deleteZone(client: QabzaClient, zoneId: string): Promise<void> {
  const { error } = await client.from('privacy_zones').delete().eq('id', zoneId);
  if (error) throw error;
}

/** Everything stored about the player, as pretty-printed JSON. */
export async function exportMyData(client: QabzaClient): Promise<string> {
  const { data, error } = await client.rpc('export_my_data');
  if (error) throw error;
  return JSON.stringify(data, null, 2);
}

const messages: Record<string, string> = {
  '23514': 'You already have the most privacy zones allowed. Remove one first.',
  '22023': "That zone isn't valid. Pick a size from the list and try again.",
};

/** A message for a failed zone or export request (never the raw server text). */
export function privacyErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  return (
    (typeof code === 'string' ? messages[code] : undefined) ??
    'Something went wrong. Check your connection and try again.'
  );
}
