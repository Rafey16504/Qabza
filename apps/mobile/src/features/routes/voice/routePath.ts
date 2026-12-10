import type { LatLng } from '@/features/map/types';

// A followed route as one path in local metres (equirectangular around its first point: routes are a few km at most,
// so the error is far below GPS noise). Voice directions measure progress, turns and "off route" on it.

const metresPerDegLat = 111_320;

export interface LocalPoint {
  x: number;
  y: number;
}

export interface RoutePath {
  points: LocalPoint[];
  /** Distance along the path at each point. */
  along: number[];
  totalM: number;
  /** The route ends where it starts (a loop). */
  closed: boolean;
  toLocal: (lat: number, lng: number) => LocalPoint;
}

export interface PathMatch {
  alongM: number;
  distanceM: number;
}

/** Joins the route's lines in order (the drawn legs or one routed line). Null when there's nothing to follow. */
export function buildRoutePath(
  lines: readonly (readonly LatLng[])[],
  closeWithinM: number,
): RoutePath | null {
  const first = lines.find((line) => line.length > 0)?.[0];
  if (!first) return null;
  const metresPerDegLng = metresPerDegLat * Math.cos((first.latitude * Math.PI) / 180);
  const toLocal = (lat: number, lng: number): LocalPoint => ({
    x: (lng - first.longitude) * metresPerDegLng,
    y: (lat - first.latitude) * metresPerDegLat,
  });
  const points: LocalPoint[] = [];
  const along: number[] = [];
  let totalM = 0;
  for (const line of lines) {
    for (const coord of line) {
      const point = toLocal(coord.latitude, coord.longitude);
      const prev = points.at(-1);
      if (prev) {
        const step = distance(prev, point);
        // Legs share their joining point; a repeated point would make a zero-length segment.
        if (step < 0.01) continue;
        totalM += step;
      }
      points.push(point);
      along.push(totalM);
    }
  }
  if (points.length < 2) return null;
  const start = points[0];
  const end = points.at(-1);
  const closed = start !== undefined && end !== undefined && distance(start, end) <= closeWithinM;
  return { points, along, totalM, closed, toLocal };
}

export function distance(a: LocalPoint, b: LocalPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** The point at a distance along the path (clamped to its ends). */
export function pointAt(path: RoutePath, alongM: number): LocalPoint {
  const { points, along } = path;
  const target = Math.min(Math.max(alongM, 0), path.totalM);
  let lo = 0;
  let hi = along.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((along[mid] ?? 0) <= target) lo = mid;
    else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  if (!a || !b) return points[0] ?? { x: 0, y: 0 };
  const span = (along[hi] ?? 0) - (along[lo] ?? 0);
  const share = span > 0 ? (target - (along[lo] ?? 0)) / span : 0;
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
}

/**
 * Where the point sits on the stretch of path between two distances: the nearest spot, except that a spot up to
 * `slackM` farther away but earlier along wins (an out-and-back or a lap passes the same street twice: the earlier
 * pass is the one the player is on). Null when the stretch is empty.
 */
export function matchOnPath(
  path: RoutePath,
  point: LocalPoint,
  fromM: number,
  toM: number,
  slackM: number,
): PathMatch | null {
  const matches: PathMatch[] = [];
  const { points, along } = path;
  for (let i = 0; i < points.length - 1; i++) {
    const startM = along[i] ?? 0;
    const endM = along[i + 1] ?? 0;
    if (endM < fromM || startM > toM) continue;
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) continue;
    const match = nearestOnSegment(a, b, point, startM, endM);
    if (match.alongM < fromM || match.alongM > toM) {
      // Only part of this segment is in the stretch: use its nearest end inside it.
      const clampedM = Math.min(Math.max(match.alongM, fromM), toM);
      matches.push({ alongM: clampedM, distanceM: distance(pointAt(path, clampedM), point) });
    } else {
      matches.push(match);
    }
  }
  if (matches.length === 0) return null;
  const best = Math.min(...matches.map((match) => match.distanceM));
  let chosen: PathMatch | null = null;
  for (const match of matches) {
    if (match.distanceM > best + slackM) continue;
    if (!chosen || match.alongM < chosen.alongM) chosen = match;
  }
  return chosen;
}

function nearestOnSegment(
  a: LocalPoint,
  b: LocalPoint,
  p: LocalPoint,
  startM: number,
  endM: number,
): PathMatch {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const share =
    lengthSq > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq)) : 0;
  const spot = { x: a.x + dx * share, y: a.y + dy * share };
  return { alongM: startM + (endM - startM) * share, distanceM: distance(spot, p) };
}
