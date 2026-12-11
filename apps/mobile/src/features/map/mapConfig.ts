import type { LatLng } from './types';

// Map tuning in one place (units in names). The basemap style is resolved inside QabzaMap.
export const mapConfig = {
  /** Where the camera starts before the first location fix, or when location is off: central Lahore. */
  fallbackCenter: { latitude: 31.5497, longitude: 74.3436 } satisfies LatLng,
  fallbackZoom: 11,
  /** Zoom while following the player: the street they're on and its neighbours, about 150 m across a phone. */
  followZoom: 17.25,
  recenterAnimationMs: 600,
  /** While recording the camera glides from fix to fix: just under the time between two, so it never falls behind. */
  followFixAnimationMs: 900,
  /** The camera must hold still this long before the map reports a new viewport. */
  viewportSettleMs: 250,
  /** Space (pt) kept between a fitted route and the map's edges. */
  fitPaddingPt: 40,
  /** The compass's corner: it sits 8 pt from the top end edges and is about 40 pt wide; keep this much clear of it. */
  compassClearPt: 56,
  /** How long the camera takes to frame a new box (frameBounds); 0 with reduced motion. */
  frameAnimationMs: 600,
} as const;
