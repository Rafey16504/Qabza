import { voiceConfig } from '../routesConfig';

import { distance, pointAt, type LocalPoint, type RoutePath } from './routePath';

// Turns worked out from the route's shape (owner, step 50: one method for drawn, auto-built, saved and older routes;
// no street names, nothing stored). At each corner the heading a few metres before is compared with the heading a few
// metres after, so a gentle bend stays "continue" and a sharp corner drawn as several close points is one turn.

export type TurnKind =
  'slightLeft' | 'turnLeft' | 'sharpLeft' | 'slightRight' | 'turnRight' | 'sharpRight' | 'uTurn';

export interface Turn {
  alongM: number;
  kind: TurnKind;
}

/** Signed change of heading in degrees, (-180, 180]: positive turns right (clockwise). */
function headingChangeDeg(before: LocalPoint, at: LocalPoint, after: LocalPoint): number {
  const inDeg = (Math.atan2(at.x - before.x, at.y - before.y) * 180) / Math.PI;
  const outDeg = (Math.atan2(after.x - at.x, after.y - at.y) * 180) / Math.PI;
  let change = outDeg - inDeg;
  while (change <= -180) change += 360;
  while (change > 180) change -= 360;
  return change;
}

export function turnKind(changeDeg: number): TurnKind | null {
  const { minTurnDeg, slightBelowDeg, sharpFromDeg, uTurnFromDeg } = voiceConfig;
  const size = Math.abs(changeDeg);
  if (size < minTurnDeg) return null;
  if (size >= uTurnFromDeg) return 'uTurn';
  const right = changeDeg > 0;
  if (size < slightBelowDeg) return right ? 'slightRight' : 'slightLeft';
  if (size >= sharpFromDeg) return right ? 'sharpRight' : 'sharpLeft';
  return right ? 'turnRight' : 'turnLeft';
}

/** The route's turns in order along it. None near the ends: the start and finish are announced on their own. */
export function findTurns(path: RoutePath): Turn[] {
  const { turnWindowM, turnClusterM, turnEdgeSkipM } = voiceConfig;
  const corners: { alongM: number; changeDeg: number }[] = [];
  for (let i = 1; i < path.points.length - 1; i++) {
    const alongM = path.along[i] ?? 0;
    const at = path.points[i];
    if (!at || alongM < turnEdgeSkipM || alongM > path.totalM - turnEdgeSkipM) continue;
    const before = pointAt(path, alongM - turnWindowM);
    const after = pointAt(path, alongM + turnWindowM);
    if (distance(before, at) < 1 || distance(at, after) < 1) continue;
    const changeDeg = headingChangeDeg(before, at, after);
    if (Math.abs(changeDeg) >= voiceConfig.minTurnDeg) corners.push({ alongM, changeDeg });
  }

  // Corners close together are one turn, at its sharpest point.
  const turns: Turn[] = [];
  let cluster: { alongM: number; changeDeg: number }[] = [];
  const flush = () => {
    let sharpest = cluster[0];
    for (const corner of cluster) {
      if (sharpest && Math.abs(corner.changeDeg) > Math.abs(sharpest.changeDeg)) sharpest = corner;
    }
    const kind = sharpest ? turnKind(sharpest.changeDeg) : null;
    if (sharpest && kind) turns.push({ alongM: sharpest.alongM, kind });
    cluster = [];
  };
  for (const corner of corners) {
    const last = cluster.at(-1);
    if (last && corner.alongM - last.alongM > turnClusterM) flush();
    cluster.push(corner);
  }
  flush();
  return turns;
}
