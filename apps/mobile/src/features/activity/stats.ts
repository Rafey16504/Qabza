import type { ActivityType } from '@qabza/shared';

import { recorderConfig } from './recorderConfig';

/** The fields of a stored point the live stats need. `segment` changes on every resume, so pauses add no distance. */
export interface StatPoint {
  segment: number;
  tsMs: number;
  lat: number;
  lng: number;
  accuracyM: number | null;
}

const earthRadiusM = 6_371_008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres (haversine); plenty for display between fixes a few metres apart. */
export function haversineM(
  a: Pick<StatPoint, 'lat' | 'lng'>,
  b: Pick<StatPoint, 'lat' | 'lng'>,
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * How far a fix may sit from the last counted one and still be standing jitter: its accuracy, clamped to
 * jitterMinRadiusM..jitterMaxRadiusM (the server's private.jitter_kept). Wi-Fi / cell fixes indoors hop 3-13 m while the
 * phone lies still (S22, 2026-12-12), so a flat few metres isn't enough. Unknown accuracy gets the widest radius.
 */
export function jitterRadiusM(accuracyM: number | null): number {
  return Math.min(
    Math.max(accuracyM ?? recorderConfig.jitterMaxRadiusM, recorderConfig.jitterMinRadiusM),
    recorderConfig.jitterMaxRadiusM,
  );
}

function isUsable(point: StatPoint): boolean {
  return point.accuracyM !== null && point.accuracyM <= recorderConfig.displayAccuracyCutoffM;
}

/**
 * Live distance for the screen. Drops inaccurate fixes, ignores standing jitter (jitterRadiusM), adds nothing across a
 * pause (segment change) and nothing for an impossible jump (the anchor moves on so later steps still count).
 */
export function trailDistanceM(points: readonly StatPoint[], type: ActivityType): number {
  return createDistanceMeter(type).add(points);
}

/** trailDistanceM fed a few fixes at a time (the background task can't re-read the whole trail for every fix). */
export function createDistanceMeter(type: ActivityType): {
  /** Feeds fixes in recorded order (only new ones each time); returns the distance so far. */
  add: (points: readonly StatPoint[]) => number;
} {
  const maxSpeedMps = recorderConfig.maxPlausibleSpeedMps[type];
  let total = 0;
  let anchor: StatPoint | null = null;
  return {
    add: (points) => {
      for (const point of points) {
        if (!isUsable(point)) continue;
        if (anchor?.segment !== point.segment) {
          anchor = point;
          continue;
        }
        const stepM = haversineM(anchor, point);
        if (stepM < jitterRadiusM(point.accuracyM)) continue;
        const dtS = (point.tsMs - anchor.tsMs) / 1000;
        if (dtS > 0 && stepM / dtS <= maxSpeedMps) total += stepM;
        anchor = point;
      }
      return total;
    },
  };
}

/** Recorded time, excluding pauses: time banked by earlier runs plus the running one. */
export function activeElapsedMs(
  activity: { activeMs: number; runStartedAtMs: number | null },
  nowMs: number,
): number {
  const running =
    activity.runStartedAtMs === null ? 0 : Math.max(0, nowMs - activity.runStartedAtMs);
  return activity.activeMs + running;
}

/** Seconds per kilometre, or null until there's enough distance for the number to mean something. */
export function paceSPerKm(distanceM: number, elapsedMs: number): number | null {
  if (distanceM < recorderConfig.paceMinDistanceM || elapsedMs <= 0) return null;
  return elapsedMs / 1000 / (distanceM / 1000);
}

/** Average speed in km/h (cycling shows this instead of pace), or null under the same distance floor. */
export function speedKmh(distanceM: number, elapsedMs: number): number | null {
  if (distanceM < recorderConfig.paceMinDistanceM || elapsedMs <= 0) return null;
  return distanceM / 1000 / (elapsedMs / 3_600_000);
}
