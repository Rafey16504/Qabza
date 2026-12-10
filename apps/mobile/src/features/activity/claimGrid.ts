import type { StatPoint } from './stats';

// The estimate's grid: 10 m cells in EPSG:6933 metres like the server's private.area_cells (a cell counts when its
// centre is inside the area). Plain maths, shared by the corridor and loop parts of the claim estimate.

export interface XY {
  x: number;
  y: number;
}

// EPSG:6933 (EASE-Grid 2.0): Lambert cylindrical equal-area on the WGS84 ellipsoid, standard parallel 30°. Exact, so
// the phone's cell keys equal the server's (the land fence reads server cells by key).
const semiMajorM = 6_378_137;
const e2 = 0.006_694_379_990_141_3;
const e = Math.sqrt(e2);
const toRad = (deg: number) => (deg * Math.PI) / 180;
const sin30 = Math.sin(Math.PI / 6);
const k0 = Math.cos(Math.PI / 6) / Math.sqrt(1 - e2 * sin30 * sin30);

const q = (sinPhi: number) =>
  (1 - e2) *
  (sinPhi / (1 - e2 * sinPhi * sinPhi) -
    (1 / (2 * e)) * Math.log((1 - e * sinPhi) / (1 + e * sinPhi)));

/** Lambert cylindrical equal-area, standard parallel 30° (EPSG:6933), in metres. */
export function project(point: Pick<StatPoint, 'lat' | 'lng'>): XY {
  return {
    x: semiMajorM * k0 * toRad(point.lng),
    y: (semiMajorM * q(Math.sin(toRad(point.lat)))) / (2 * k0),
  };
}

export function distanceToSegment(px: number, py: number, a: XY, b: XY): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lengthSq));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

export const cellKey = (cx: number, cy: number) => `${String(cx)},${String(cy)}`;

export function parseKey(key: string): [number, number] {
  const comma = key.indexOf(',');
  return [Number(key.slice(0, comma)), Number(key.slice(comma + 1))];
}

/** Calls `visit` for every cell whose centre lies within `radiusM` of the segment a–b. */
export function forCellsNearSegment(
  a: XY,
  b: XY,
  radiusM: number,
  cellM: number,
  visit: (cx: number, cy: number) => void,
): void {
  const minCx = Math.floor((Math.min(a.x, b.x) - radiusM) / cellM);
  const maxCx = Math.floor((Math.max(a.x, b.x) + radiusM) / cellM);
  const minCy = Math.floor((Math.min(a.y, b.y) - radiusM) / cellM);
  const maxCy = Math.floor((Math.max(a.y, b.y) + radiusM) / cellM);
  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cy = minCy; cy <= maxCy; cy++) {
      if (distanceToSegment((cx + 0.5) * cellM, (cy + 0.5) * cellM, a, b) <= radiusM) {
        visit(cx, cy);
      }
    }
  }
}
