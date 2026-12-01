import type { LatLng, MapBounds } from './types';

// Display framing only (never a measurement): a route shorter than this still opens at street level, not zoom 22.
const minSpanDeg = 0.002;

/** The box around every point, grown to a minimum span; null without points. */
export function boundsOf(points: readonly LatLng[]): MapBounds | null {
  if (points.length === 0) return null;
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const { latitude, longitude } of points) {
    west = Math.min(west, longitude);
    east = Math.max(east, longitude);
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);
  }
  const padLng = Math.max(0, minSpanDeg - (east - west)) / 2;
  const padLat = Math.max(0, minSpanDeg - (north - south)) / 2;
  return { west: west - padLng, south: south - padLat, east: east + padLng, north: north + padLat };
}
