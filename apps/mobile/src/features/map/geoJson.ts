import { z } from 'zod';

import type { LatLng } from './types';

// GeoJSON the server sends (st_asgeojson): parsed at the boundary and turned into plain map types.

const positionSchema = z.tuple([z.number(), z.number()]).rest(z.number());

export const multiLineStringSchema = z.object({
  type: z.literal('MultiLineString'),
  coordinates: z.array(z.array(positionSchema)),
});
export type MultiLineStringJson = z.infer<typeof multiLineStringSchema>;

/** Each line of a MultiLineString as points (extra ordinates such as M are dropped). */
export function toLines(geometry: MultiLineStringJson | null | undefined): LatLng[][] {
  return (geometry?.coordinates ?? []).map((line) =>
    line.map(([longitude, latitude]) => ({ latitude, longitude })),
  );
}
