import type { ActivityType } from '@qabza/shared';

import type { LatLng } from '@/features/map/types';

// Snap-to-paths source, provider-neutral (game-design.md §2 "Planned routes"). Today it is Mapbox Directions
// (mapboxDirections.ts); a self-hosted OSRM / Valhalla can replace it behind the same interface.

export type RoutingProfile = 'walking' | 'cycling';

export function routingProfileFor(type: ActivityType): RoutingProfile {
  return type === 'cycle' ? 'cycling' : 'walking';
}

/** Why a leg could not be snapped: no path joins the points, or the service could not be reached. */
export class RoutingError extends Error {
  constructor(readonly reason: 'noRoute' | 'unavailable') {
    super(reason);
    this.name = 'RoutingError';
  }
}

export interface RoutingProvider {
  /** A path on foot or by bike from one point to the next, both ends included. Throws RoutingError. */
  leg(from: LatLng, to: LatLng, profile: RoutingProfile, signal?: AbortSignal): Promise<LatLng[]>;
  /**
   * One path through every point in order (at most `maxPathPoints`), e.g. a loop that starts and ends at the same
   * point. Throws RoutingError.
   */
  path(points: LatLng[], profile: RoutingProfile, signal?: AbortSignal): Promise<LatLng[]>;
}

/** Most points one path request may carry (Mapbox Directions allows 25 for walking and cycling). */
export const maxPathPoints = 25;
