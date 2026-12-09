import type { ActivityType } from '@qabza/shared';

import { recorderConfig } from './recorderConfig';
import type { StatPoint } from './stats';
import { continuesTrail } from './trailJoin';

// The live "claim estimate": roughly what the corridor alone would cover, counted on the same kind of grid the server
// uses (10 m cells in EPSG:6933, a cell counts when its centre is inside the corridor). It is only an estimate, shown
// as one: the server decides (loops, privacy zones, anti-cheat, contests and its own cleaning are not in it).

const earthRadiusM = 6_371_007.2;
const cos30 = Math.cos(Math.PI / 6);
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Lambert cylindrical equal-area, standard parallel 30° (EPSG:6933), in metres. */
function project(point: Pick<StatPoint, 'lat' | 'lng'>): { x: number; y: number } {
  return {
    x: earthRadiusM * toRad(point.lng) * cos30,
    y: (earthRadiusM * Math.sin(toRad(point.lat))) / cos30,
  };
}

function distanceToSegment(
  px: number,
  py: number,
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lengthSq));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

const jitterRadiusM = (accuracyM: number) =>
  Math.min(Math.max(accuracyM, recorderConfig.jitterMinRadiusM), recorderConfig.jitterMaxRadiusM);

export interface ClaimEstimator {
  /** Feeds fixes in recorded order (only new ones each time). */
  add: (points: readonly StatPoint[]) => void;
  areaM2: () => number;
}

/**
 * Counts grid cells whose centre lies within the corridor half-width of the trail, like private.clean_trail: it skips
 * inaccurate fixes, bridges a pause or gap only when resumed close by (trailJoin.ts), draws no line across an
 * impossible jump, ignores fixes within their accuracy of the last counted one (standing jitter) and shows 0 until the
 * counted trail reaches minClaimDistanceM.
 */
export function createClaimEstimator(type: ActivityType): ClaimEstimator {
  const cells = new Set<string>();
  const cell = recorderConfig.estimateCellSizeM;
  const half = recorderConfig.estimateCorridorHalfWidthM;
  type Projected = StatPoint & { x: number; y: number };
  // `previous` is the last accurate fix (where a pause or gap is judged from); `kept` the last one the line runs to.
  let previous: Projected | null = null;
  let kept: Projected | null = null;
  let movedM = 0;

  const cover = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const minCx = Math.floor((Math.min(a.x, b.x) - half) / cell);
    const maxCx = Math.floor((Math.max(a.x, b.x) + half) / cell);
    const minCy = Math.floor((Math.min(a.y, b.y) - half) / cell);
    const maxCy = Math.floor((Math.max(a.y, b.y) + half) / cell);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        if (distanceToSegment((cx + 0.5) * cell, (cy + 0.5) * cell, a, b) <= half) {
          cells.add(`${String(cx)},${String(cy)}`);
        }
      }
    }
  };

  return {
    add: (points) => {
      for (const point of points) {
        if (point.accuracyM === null || point.accuracyM > recorderConfig.displayAccuracyCutoffM)
          continue;
        const projected = { ...point, ...project(point) };
        const continues =
          previous !== null &&
          continuesTrail(
            Math.hypot(projected.x - previous.x, projected.y - previous.y),
            (point.tsMs - previous.tsMs) / 1000,
            previous.segment === point.segment,
            type,
          );
        previous = projected;
        if (!continues || kept === null) {
          kept = projected;
          continue;
        }
        const stepM = Math.hypot(projected.x - kept.x, projected.y - kept.y);
        if (stepM < jitterRadiusM(point.accuracyM)) continue;
        cover(kept, projected);
        movedM += stepM;
        kept = projected;
      }
    },
    areaM2: () => (movedM < recorderConfig.minClaimDistanceM ? 0 : cells.size * cell * cell),
  };
}
