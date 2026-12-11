import { cellKey, forCellsNearSegment, type XY } from './claimGrid';

// When a loop is really closed (owner, 2026-12-11). Capture closes a loop within 20 m, so the estimate finds it while
// the player is still walking up to their line; the phone says "Loop closed" only once the trail is back within
// `touchM` of its earlier line, or across it. Every such touch makes a closed line (the trail from the earlier point to
// now, plus the short gap); an area is closed when one of those lines winds around it. A touch somewhere else on the
// trail doesn't, so a loop still open elsewhere stays quiet.

export interface TrailTouch {
  /** Adds the next stretch of the line; returns whether it newly touched earlier trail. */
  add: (a: XY, b: XY) => boolean;
  /** The same look for a fix `b` too close to the end of the line (`a`) to be added to it: standing at the start. */
  look: (a: XY, b: XY) => boolean;
  /** Whether the touches so far close the trail around `point` (which lies well off the line). */
  closes: (point: XY) => boolean;
}

export interface TouchConfig {
  cellM: number;
  /** The trail is back on its line within this distance of it. */
  touchM: number;
  /** Trail this recent (along the line) is the stretch being walked, not earlier trail. */
  minGapM: number;
}

// About ten passes over the same 10 m: later ones touch the same line, so they needn't be kept (standing for hours
// would otherwise compare every fix with all before it).
const maxPerCell = 48;

interface Touch {
  /** The earlier stretch touched (index of its first vertex) and the point on it. */
  from: number;
  p: XY;
  /** The stretch that touched it and the point on that one. */
  to: number;
  q: XY;
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Where p is closest to a–b, as a share of the way along. */
function along(p: XY, a: XY, b: XY): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  return lengthSq === 0 ? 0 : clamp01(((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq);
}

const at = (a: XY, b: XY, t: number): XY => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

/** The closest points of a–b and c–d, as shares along each (the crossing when they cross). */
function closest(a: XY, b: XY, c: XY, d: XY): { s: number; t: number; distanceM: number } {
  const denominator = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (denominator !== 0) {
    const s = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / denominator;
    const t = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / denominator;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) return { s, t, distanceM: 0 };
  }
  // Not crossing: the closest pair has an end of one of them.
  const pairs = [
    { s: 0, t: along(a, c, d) },
    { s: 1, t: along(b, c, d) },
    { s: along(c, a, b), t: 0 },
    { s: along(d, a, b), t: 1 },
  ].map((pair) => ({ ...pair, distanceM: distance(at(a, b, pair.s), at(c, d, pair.t)) }));
  return pairs.reduce((best, pair) => (pair.distanceM < best.distanceM ? pair : best));
}

/** The turn from `a` to `b` as seen from `point`, in radians (−π to π). */
function turn(point: XY, a: XY, b: XY): number {
  const ax = a.x - point.x;
  const ay = a.y - point.y;
  const bx = b.x - point.x;
  const by = b.y - point.y;
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
}

export function createTrailTouch({ cellM, touchM, minGapM }: TouchConfig): TrailTouch {
  const vertices: XY[] = [];
  /** The length of the line up to each vertex. */
  const lengths: number[] = [];
  /** Stretches (by first vertex) that come within touchM of each cell. */
  const byCell = new Map<string, number[]>();
  const touches: Touch[] = [];
  /** The earlier stretches the last stretch touched: walking along them is one touch. */
  let touching: number[] = [];
  const halfDiagonalM = cellM * Math.SQRT1_2;

  const touchesOf = (a: XY, b: XY, to: number): Touch[] => {
    const near = new Set<number>();
    forCellsNearSegment(a, b, halfDiagonalM, cellM, (cx, cy) => {
      for (const i of byCell.get(cellKey(cx, cy)) ?? []) near.add(i);
    });
    const found: Touch[] = [];
    for (const from of [...near].sort((i, j) => i - j)) {
      const c = vertices[from];
      const d = vertices[from + 1];
      if (c === undefined || d === undefined) continue;
      const { s, t, distanceM } = closest(a, b, c, d);
      const p = at(c, d, t);
      const q = at(a, b, s);
      const gapM = (lengths[to] ?? 0) + distance(a, q) - ((lengths[from] ?? 0) + distance(c, p));
      if (distanceM <= touchM && gapM >= minGapM) found.push({ from, p, to, q });
    }
    return found;
  };

  /** Records where a–b, from the last vertex on, newly touches earlier trail. */
  const look = (a: XY, b: XY): boolean => {
    const found = touchesOf(a, b, vertices.length - 1);
    const fresh = found.filter(
      (touch, i) =>
        touch.from !== (found[i - 1]?.from ?? NaN) + 1 &&
        !touching.some((from) => Math.abs(from - touch.from) <= 2),
    );
    touches.push(...fresh);
    touching = found.map((touch) => touch.from);
    return fresh.length > 0;
  };

  return {
    look: (a, b) => vertices.length > 0 && look(a, b),
    add: (a, b) => {
      if (vertices.length === 0) {
        vertices.push(a);
        lengths.push(0);
      }
      const to = vertices.length - 1;
      const touched = look(a, b);
      vertices.push(b);
      lengths.push((lengths[to] ?? 0) + distance(a, b));
      forCellsNearSegment(a, b, halfDiagonalM + touchM, cellM, (cx, cy) => {
        const key = cellKey(cx, cy);
        const list = byCell.get(key);
        if (list === undefined) byCell.set(key, [to]);
        else if (list.length < maxPerCell) list.push(to);
      });
      return touched;
    },
    closes: (point) => {
      if (touches.length === 0) return false;
      // The turn around the point up to each vertex, so each touch costs a few steps however long the trail is.
      const turned = [0];
      for (let i = 1; i < vertices.length; i++) {
        const a = vertices[i - 1];
        const b = vertices[i];
        turned.push((turned[i - 1] ?? 0) + (a && b ? turn(point, a, b) : 0));
      }
      return touches.some(({ from, p, to, q }) => {
        const first = vertices[from + 1];
        const last = vertices[to];
        if (first === undefined || last === undefined) return false;
        const round =
          turn(point, p, first) +
          ((turned[to] ?? 0) - (turned[from + 1] ?? 0)) +
          turn(point, last, q) +
          turn(point, q, p);
        return Math.abs(round) > Math.PI;
      });
    },
  };
}
