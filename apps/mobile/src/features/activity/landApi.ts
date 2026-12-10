import { z } from 'zod';

import type { QabzaClient } from '@/lib/supabase';

import { cellKey } from './claimGrid';

// The player's own cells around a point (public.my_cells_near, owner-only under RLS), for the live estimate's land
// fence (step 44). A plain function that takes the client, so the integration test runs it against the local stack.

const cellsRow = z.object({ cx: z.array(z.number().int()), cy: z.array(z.number().int()) });

/** Parses the RPC's one row into cell keys; anything malformed gives no cells. */
export function parseCellsRows(rows: unknown): Set<string> {
  const row = z.array(cellsRow).safeParse(rows);
  const first = row.success ? row.data[0] : undefined;
  if (!first || first.cx.length !== first.cy.length) return new Set();
  return new Set(first.cx.map((cx, i) => cellKey(cx, first.cy[i] ?? 0)));
}

/** My cells within `radiusM` (at most 3 km) of a point, as estimate cell keys. */
export async function fetchMyCellsNear(
  client: QabzaClient,
  point: { lat: number; lng: number },
  radiusM: number,
): Promise<Set<string>> {
  const { data, error } = await client.rpc('my_cells_near', {
    p_lat: point.lat,
    p_lng: point.lng,
    p_radius_m: radiusM,
  });
  if (error) throw error;
  return parseCellsRows(data);
}
