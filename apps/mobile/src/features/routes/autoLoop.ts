import { routeMaxLengthM, routeMaxPoints, type ActivityType } from '@qabza/shared';

import type { LatLng } from '@/features/map/types';

import { lineDistanceM } from './routeDraft';
import { autoLoopConfig } from './routesConfig';
import type { RouteProjection } from './routesApi';
import { RoutingError } from './routing';

// Auto-built loops (step 22): a few candidate loops from one start point, each a square of waypoints on a circle
// that passes through the start, routed as one path by the RoutingProvider. "Prefer new land" scores them by the
// server's projected new + taken area; otherwise the one closest to the target distance wins. Pure apart from the
// injected path / project calls, so it is unit-tested with fakes.

const metresPerDegreeLat = 111_320;

/** The point `distanceM` from `from` along `bearingDeg` (0 = north, clockwise); fine at city scale. */
export function offsetPoint(from: LatLng, distanceM: number, bearingDeg: number): LatLng {
  const rad = (bearingDeg * Math.PI) / 180;
  const cosLat = Math.cos((from.latitude * Math.PI) / 180);
  return {
    latitude: from.latitude + (distanceM * Math.cos(rad)) / metresPerDegreeLat,
    longitude: from.longitude + (distanceM * Math.sin(rad)) / (metresPerDegreeLat * cosLat),
  };
}

/**
 * Waypoints of a loop of about `sizeM` once routed: start, three corners of a square inscribed in a circle that passes
 * through the start (its centre lies along `bearingDeg`), then the start again.
 */
export function loopWaypoints(start: LatLng, sizeM: number, bearingDeg: number): LatLng[] {
  const radiusM = sizeM / (4 * Math.SQRT2 * autoLoopConfig.detourFactor);
  const centre = offsetPoint(start, radiusM, bearingDeg);
  const startAngle = bearingDeg + 180;
  const corners = [90, 180, 270].map((turn) => offsetPoint(centre, radiusM, startAngle + turn));
  return [start, ...corners, start];
}

/** Evenly spread directions for one build, turned by `seedDeg` so each "new loop" tries different ones. */
export function candidateBearings(
  seedDeg: number,
  count = autoLoopConfig.candidatesPerBuild,
): number[] {
  return Array.from(
    { length: count },
    (_, i) => (((seedDeg + (i * 360) / count) % 360) + 360) % 360,
  );
}

export function defaultTargetM(type: ActivityType): number {
  return autoLoopConfig.targetDefaultM[type];
}

/** The target one "less" (-1) or "more" (+1) step away, kept within what a route may be. */
export function stepTarget(targetM: number, type: ActivityType, direction: 1 | -1): number {
  const next = targetM + direction * autoLoopConfig.targetStepM[type];
  return Math.min(routeMaxLengthM, Math.max(autoLoopConfig.minTargetM, next));
}

export interface LoopCandidate {
  line: LatLng[];
  distanceM: number;
  /** What it would capture today; null when it wasn't projected or the projection failed. */
  projection: RouteProjection | null;
}

const offShare = (distanceM: number, targetM: number) => Math.abs(distanceM / targetM - 1);

/** What a loop would earn that isn't already the player's. */
export const gainM2 = (p: RouteProjection | null) => (p ? p.newM2 + p.takenM2 : 0);

/**
 * The loop to offer. Prefer new land: the most new + taken area among loops near the target (closer distance breaks
 * ties). Otherwise: the one closest to the target.
 */
export function pickLoop(
  candidates: readonly LoopCandidate[],
  targetM: number,
  preferNewLand: boolean,
): LoopCandidate | null {
  const byDistance = [...candidates].sort(
    (a, b) => offShare(a.distanceM, targetM) - offShare(b.distanceM, targetM),
  );
  if (!preferNewLand) return byDistance[0] ?? null;
  const near = byDistance.filter(
    (c) => offShare(c.distanceM, targetM) <= autoLoopConfig.preferWithinShare,
  );
  const pool = near.length > 0 ? near : byDistance;
  // The sort is stable, so equal gains keep the closer-distance order.
  return [...pool].sort((a, b) => gainM2(b.projection) - gainM2(a.projection))[0] ?? null;
}

export interface BuildLoopDeps {
  /** One routed path through the points (RoutingProvider.path with the profile bound). */
  path: (points: LatLng[], signal?: AbortSignal) => Promise<LatLng[]>;
  /** The server's projected capture of a line. */
  project: (line: LatLng[]) => Promise<RouteProjection>;
}

export interface BuildLoopOptions {
  start: LatLng;
  targetM: number;
  preferNewLand: boolean;
  seedDeg: number;
  signal?: AbortSignal;
}

const withinLimits = (line: LatLng[], distanceM: number) =>
  line.length >= 2 && line.length <= routeMaxPoints && distanceM <= routeMaxLengthM;

async function routeCandidate(
  deps: BuildLoopDeps,
  { start, targetM, signal }: BuildLoopOptions,
  bearingDeg: number,
): Promise<LoopCandidate | null> {
  let line = await deps.path(loopWaypoints(start, targetM, bearingDeg), signal);
  let distanceM = lineDistanceM(line);
  if (distanceM > 0 && offShare(distanceM, targetM) > autoLoopConfig.resizeOffShare) {
    // One resize: scale the waypoint square by how far off the first path came out.
    const resized = await deps
      .path(loopWaypoints(start, (targetM * targetM) / distanceM, bearingDeg), signal)
      .catch(() => null);
    const resizedM = resized ? lineDistanceM(resized) : 0;
    if (resized && offShare(resizedM, targetM) < offShare(distanceM, targetM)) {
      line = resized;
      distanceM = resizedM;
    }
  }
  return withinLimits(line, distanceM) ? { line, distanceM, projection: null } : null;
}

async function project(deps: BuildLoopDeps, candidate: LoopCandidate): Promise<LoopCandidate> {
  const projection = await deps.project(candidate.line).catch(() => null);
  return { ...candidate, projection };
}

/**
 * Builds a few candidate loops from the start and returns the one to offer (projected). Throws RoutingError when no
 * candidate could be routed ('unavailable' when the service failed, else 'noRoute').
 */
export async function buildLoop(
  deps: BuildLoopDeps,
  options: BuildLoopOptions,
): Promise<LoopCandidate> {
  const settled = await Promise.allSettled(
    candidateBearings(options.seedDeg).map((bearing) => routeCandidate(deps, options, bearing)),
  );
  const routed: LoopCandidate[] = [];
  let unavailable = false;
  for (const result of settled) {
    if (result.status === 'fulfilled') {
      if (result.value) routed.push(result.value);
    } else if (!(result.reason instanceof RoutingError && result.reason.reason === 'noRoute')) {
      unavailable = true;
    }
  }
  if (routed.length === 0) throw new RoutingError(unavailable ? 'unavailable' : 'noRoute');

  if (options.preferNewLand) {
    const projected = await Promise.all(routed.map((c) => project(deps, c)));
    const best = pickLoop(projected, options.targetM, true);
    if (best) return best;
  }
  const best = pickLoop(routed, options.targetM, false);
  if (!best) throw new RoutingError('noRoute');
  return project(deps, best);
}
