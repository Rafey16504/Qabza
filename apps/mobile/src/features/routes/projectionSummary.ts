import type { RouteProjection } from './routesApi';
import type { ProjectionState } from './useRouteProjection';

/** The projection to show: the answer, or the last one while a newer line is worked out. */
export function shownProjection(state: ProjectionState): RouteProjection | null {
  if (state.status === 'ready') return state.projection;
  if (state.status === 'loading') return state.last;
  return null;
}

/** The capture headline: land the route would claim (new + taken); land already yours isn't claimed again. */
export function claimM2(projection: RouteProjection | null): number | null {
  return projection ? projection.newM2 + projection.takenM2 : null;
}
