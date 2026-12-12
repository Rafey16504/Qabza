import type { LatLng } from './types';

// Map tuning in one place (units in names). The basemap style is resolved inside QabzaMap.
export const mapConfig = {
  /** Where the camera starts before the first location fix, or when location is off: central Lahore. */
  fallbackCenter: { latitude: 31.5497, longitude: 74.3436 } satisfies LatLng,
  fallbackZoom: 11,
  /** Zoom while following the player: the street they're on and its neighbours, about 150 m across a phone. */
  followZoom: 17.25,
  recenterAnimationMs: 600,
  /** While recording the camera and the dot glide from fix to fix over this long: the time between two screen reads
   * (recorderConfig.liveRefreshIntervalMs), so they keep moving; a fix that comes early starts the next glide from
   * wherever they are. */
  followFixAnimationMs: 1000,
  /** More new fixes than this at once (back from the background) and the dot jumps to the newest instead of racing
   * along them, which would also re-send the whole trail every frame. */
  glideMaxFixes: 5,
  /** How often the gliding dot is redrawn (about 30 a second). */
  glideFrameMs: 33,
  /** The camera must hold still this long before the map reports a new viewport. */
  viewportSettleMs: 250,
  /** Space (pt) kept between a fitted route and the map's edges. */
  fitPaddingPt: 40,
  /** The compass's corner: it sits 8 pt from the top end edges and is about 40 pt wide; keep this much clear of it. */
  compassClearPt: 56,
  /** How long the camera takes to frame a new box (frameBounds); 0 with reduced motion. */
  frameAnimationMs: 600,
  /** Disk kept for map tiles seen before (Mapbox's own default is 50 MB), so familiar streets draw offline. */
  tileCacheBytes: 300 * 1024 * 1024,
} as const;
