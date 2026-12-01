import type { LatLng, MapBounds } from './types';

// Display only: the server measures zones on the spheroid. A sphere is close enough to draw a circle on the map.
const earthRadiusM = 6_371_008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** The point `distanceM` from `from` along `bearingRad` (0 = north, clockwise). */
function destination(from: LatLng, distanceM: number, bearingRad: number): LatLng {
  const d = distanceM / earthRadiusM;
  const lat1 = toRad(from.latitude);
  const lng1 = toRad(from.longitude);
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearingRad),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearingRad) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { latitude: toDeg(lat2), longitude: toDeg(lng2) };
}

/** A closed ring of [lng, lat] positions approximating a circle (first position repeated last). */
export function circleRing(center: LatLng, radiusM: number, steps = 64): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const p = destination(center, radiusM, (2 * Math.PI * (i % steps)) / steps);
    ring.push([p.longitude, p.latitude]);
  }
  return ring;
}

/** The centre of a box (fine for the small boxes a city-zoom map shows). */
export function centerOf(bounds: MapBounds): LatLng {
  return {
    latitude: (bounds.south + bounds.north) / 2,
    longitude: (bounds.west + bounds.east) / 2,
  };
}
