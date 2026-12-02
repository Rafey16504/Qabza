import type { LatLng } from './types';

// Map tuning in one place (units in names). The basemap style is resolved inside QabzaMap.
export const mapConfig = {
  /** Where the camera starts before the first location fix, or when location is off: central Lahore. */
  fallbackCenter: { latitude: 31.5497, longitude: 74.3436 } satisfies LatLng,
  fallbackZoom: 11,
  /** Neighbourhood zoom while following the player: streets and parks around them, roughly 2 km across. */
  followZoom: 14,
  recenterAnimationMs: 600,
  /** The camera must hold still this long before the map reports a new viewport. */
  viewportSettleMs: 250,
  /** Space (pt) kept between a fitted route and the map's edges. */
  fitPaddingPt: 40,
  /** How long the camera takes to frame a new box (frameBounds); 0 with reduced motion. */
  frameAnimationMs: 600,
} as const;
