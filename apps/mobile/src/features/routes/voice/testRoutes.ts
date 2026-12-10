import type { LatLng } from '@/features/map/types';

import type { GuideFix } from './routeGuide';

// Test helpers: routes and walks written in metres east (x) / north (y) of a fixed spot.

const base = { latitude: 31.5, longitude: 74.3 };
const metresPerDegLat = 111_320;
const metresPerDegLng = metresPerDegLat * Math.cos((base.latitude * Math.PI) / 180);

export type Xy = [x: number, y: number];

export function toLatLng([x, y]: Xy): LatLng {
  return {
    latitude: base.latitude + y / metresPerDegLat,
    longitude: base.longitude + x / metresPerDegLng,
  };
}

export function route(...corners: Xy[]): LatLng[][] {
  return [corners.map(toLatLng)];
}

/** Fixes every `stepM` along the corners, one per `everyMs`, starting at `startMs`. */
export function walk(
  corners: Xy[],
  { stepM = 5, everyMs = 3000, startMs = 0, accuracyM = 5 } = {},
): GuideFix[] {
  const fixes: GuideFix[] = [];
  let tsMs = startMs;
  const push = ([x, y]: Xy) => {
    const { latitude, longitude } = toLatLng([x, y]);
    fixes.push({ tsMs, lat: latitude, lng: longitude, accuracyM });
    tsMs += everyMs;
  };
  const first = corners[0];
  if (first) push(first);
  for (let i = 1; i < corners.length; i++) {
    const a = corners[i - 1];
    const b = corners[i];
    if (!a || !b) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(length / stepM));
    for (let s = 1; s <= steps; s++) {
      push([a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps]);
    }
  }
  return fixes;
}
