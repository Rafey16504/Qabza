import { z } from 'zod';

import type { LatLng } from '@/features/map/types';

import { RoutingError, type RoutingProfile, type RoutingProvider } from './routing';
import { routesConfig } from './routesConfig';

// Mapbox Directions API (owner's call, step 21): one request per drawn leg, with the public pk token the map already
// uses. Sends Mapbox the two waypoints of the leg (planned points, never recorded trails). Free up to 100k requests a
// month, then paid: snapping is off unless the player turns it on.

const endpoint = 'https://api.mapbox.com/directions/v5/mapbox';

export function directionsUrl(
  from: LatLng,
  to: LatLng,
  profile: RoutingProfile,
  token: string,
): string {
  const coords = [from, to]
    .map((p) => `${p.longitude.toFixed(6)},${p.latitude.toFixed(6)}`)
    .join(';');
  const query = new URLSearchParams({
    geometries: 'geojson',
    overview: 'full',
    steps: 'false',
    alternatives: 'false',
    access_token: token,
  });
  return `${endpoint}/${profile}/${coords}?${query.toString()}`;
}

const responseSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        geometry: z.object({
          type: z.literal('LineString'),
          coordinates: z.array(z.tuple([z.number(), z.number()]).rest(z.number())),
        }),
      }),
    )
    .optional(),
});

/** The leg from a Directions response body; throws RoutingError('noRoute') when there is none. */
export function parseDirections(body: unknown): LatLng[] {
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) throw new RoutingError('unavailable');
  const coordinates = parsed.data.routes?.[0]?.geometry.coordinates;
  if (parsed.data.code !== 'Ok' || !coordinates || coordinates.length < 2) {
    throw new RoutingError('noRoute');
  }
  return coordinates.map(([longitude, latitude]) => ({ latitude, longitude }));
}

export function mapboxDirections(token: string): RoutingProvider {
  return {
    async leg(from, to, profile, signal) {
      // A plain controller + timer: AbortSignal.timeout / any aren't in every React Native runtime.
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, routesConfig.snapTimeoutMs);
      const abort = () => {
        controller.abort();
      };
      signal?.addEventListener('abort', abort);
      let response: Response;
      try {
        response = await fetch(directionsUrl(from, to, profile, token), {
          signal: controller.signal,
        });
      } catch {
        throw new RoutingError('unavailable');
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
      }
      // 422 / 404 mean "no path between these points" (e.g. a tap far from any road); anything else is the service.
      if (response.status === 422 || response.status === 404) throw new RoutingError('noRoute');
      if (!response.ok) throw new RoutingError('unavailable');
      return parseDirections(await response.json().catch(() => null));
    },
  };
}
