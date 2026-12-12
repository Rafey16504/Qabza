import type { LatLng } from '@/features/map/types';

import { recorderConfig } from './recorderConfig';

/**
 * Where a trail closed a loop without touching itself: the server closes a loop wherever the trail comes back within
 * `loop_close_distance_m` of itself, so a player who stops ~10 m short of the start still earns the loop, but the
 * drawn trail shows a gap there. For each end of each line this finds the nearest point of the same line within
 * `closeM`, at least `minTrailM` of trail away, whose enclosed ring leaves a hole in the server's band (a point inside
 * at least `holeRadiusM` from the ring), and returns the link [end, that point] to draw dashed. Pieces that resume
 * within `joinM` of where the last one stopped (a pause) count as one line, as the server's clean_trail joins them; the
 * join itself isn't drawn (a short gap can also be a privacy zone's edge). Display only: capture is the server's.
 */
export interface ClosingLinkConfig {
  closeM: number;
  minTrailM: number;
  /** The server's band reaches half the closing distance from the line: a loop needs a point inside farther away. */
  holeRadiusM: number;
  /** Spacing of the points tried for that; a hole is accepted within one step of the radius. */
  sampleStepM: number;
  /** A pause resumed within this joins two pieces into one line: the server's pause_join_distance_m. */
  joinM: number;
  /** Shorter gaps are invisible under the trail's line. */
  minGapM: number;
}

export const closingLinkConfig: ClosingLinkConfig = {
  closeM: recorderConfig.estimateLoopCloseDistanceM,
  minTrailM: recorderConfig.estimateLoopRevisitGapM,
  holeRadiusM: recorderConfig.estimateLoopCloseDistanceM / 2,
  sampleStepM: 2.5,
  joinM: recorderConfig.pauseJoinDistanceM,
  minGapM: 2,
};

interface Xy {
  x: number;
  y: number;
}

const metresPerDegLat = 110_574;
const metresPerDegLngAtEquator = 111_320;

/** Flat metres around `origin`: plenty for a trail a few km across. */
function projector(origin: LatLng) {
  const kx = metresPerDegLngAtEquator * Math.cos((origin.latitude * Math.PI) / 180);
  return {
    toXy: (p: LatLng): Xy => ({
      x: (p.longitude - origin.longitude) * kx,
      y: (p.latitude - origin.latitude) * metresPerDegLat,
    }),
    toLatLng: (p: Xy): LatLng => ({
      latitude: origin.latitude + p.y / metresPerDegLat,
      longitude: origin.longitude + p.x / kx,
    }),
  };
}

function nearestOnSegment(p: Xy, a: Xy, b: Xy): { at: Xy; share: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const share =
    lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return { at: { x: a.x + share * dx, y: a.y + share * dy }, share };
}

function edges(ring: readonly Xy[]): [Xy, Xy][] {
  return ring.map((p, i) => [p, ring[(i + 1) % ring.length] ?? p]);
}

function inside(p: Xy, ringEdges: readonly [Xy, Xy][]): boolean {
  let crossings = 0;
  for (const [a, b] of ringEdges) {
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) {
      crossings++;
    }
  }
  return crossings % 2 === 1;
}

/** Whether the ring has room inside for a point `holeRadiusM` (less one sample step) from all its edges. */
function leavesHole(ring: readonly Xy[], cfg: ClosingLinkConfig): boolean {
  const ringEdges = edges(ring);
  const xs = ring.map((p) => p.x);
  const ys = ring.map((p) => p.y);
  const needM = cfg.holeRadiusM - cfg.sampleStepM;
  const [minX, maxX] = [Math.min(...xs) + needM, Math.max(...xs) - needM];
  const [minY, maxY] = [Math.min(...ys) + needM, Math.max(...ys) - needM];
  const samples: Xy[] = [];
  for (let x = minX; x <= maxX; x += cfg.sampleStepM) {
    for (let y = minY; y <= maxY; y += cfg.sampleStepM) samples.push({ x, y });
  }
  // Middle first: a real loop is found on the first tries, so a long trail costs little.
  const mid = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  samples.sort(
    (a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y),
  );
  for (const p of samples) {
    const clear = ringEdges.every(([a, b]) => {
      const { at } = nearestOnSegment(p, a, b);
      return Math.hypot(at.x - p.x, at.y - p.y) >= needM;
    });
    if (clear && inside(p, ringEdges)) return true;
  }
  return false;
}

/** The link from the line's last point back to the line, or null. `xy` runs from that end inward. */
function linkFromEnd(xy: readonly Xy[], cfg: ClosingLinkConfig): { at: Xy; ring: Xy[] } | null {
  const end = xy[0];
  if (!end) return null;
  let walkedM = 0;
  let best: { at: Xy; gapM: number; index: number } | null = null;
  for (let i = 1; i < xy.length; i++) {
    const a = xy[i - 1] ?? end;
    const b = xy[i] ?? end;
    const segmentM = Math.hypot(b.x - a.x, b.y - a.y);
    if (walkedM + segmentM >= cfg.minTrailM) {
      const { at } = nearestOnSegment(end, a, b);
      const gapM = Math.hypot(at.x - end.x, at.y - end.y);
      // Only the part of this segment past minTrailM counts, so a point just behind the end never links to itself.
      const alongM = walkedM + Math.hypot(at.x - a.x, at.y - a.y);
      if (alongM >= cfg.minTrailM && gapM <= cfg.closeM && (!best || gapM < best.gapM)) {
        best = { at, gapM, index: i };
      }
    }
    walkedM += segmentM;
  }
  if (!best || best.gapM < cfg.minGapM) return null;
  return { at: best.at, ring: [...xy.slice(0, best.index), best.at] };
}

/** Same two points either way round: an end that closes on the start and the start that closes on that end. */
function sameLink(a: readonly Xy[], b: readonly Xy[], toleranceM: number): boolean {
  const near = (p: Xy | undefined, q: Xy | undefined) =>
    p !== undefined && q !== undefined && Math.hypot(p.x - q.x, p.y - q.y) <= toleranceM;
  return (near(a[0], b[0]) && near(a[1], b[1])) || (near(a[0], b[1]) && near(a[1], b[0]));
}

/** Consecutive pieces joined where the next starts within `joinM` of where the last stopped. */
function joinPauses(lines: readonly (readonly LatLng[])[], joinM: number): LatLng[][] {
  const joined: LatLng[][] = [];
  for (const line of lines) {
    const current = joined.at(-1);
    const end = current?.at(-1);
    const start = line[0];
    if (!current || !end || !start) {
      if (line.length > 0) joined.push([...line]);
      continue;
    }
    const { toXy } = projector(end);
    const gap = toXy(start);
    if (Math.hypot(gap.x, gap.y) <= joinM) current.push(...line);
    else joined.push([...line]);
  }
  return joined;
}

export function closingLinks(
  lines: readonly (readonly LatLng[])[],
  cfg: ClosingLinkConfig = closingLinkConfig,
): LatLng[][] {
  const links: LatLng[][] = [];
  for (const line of joinPauses(lines, cfg.joinM)) {
    const first = line[0];
    const last = line.at(-1);
    if (!first || !last || line.length < 3) continue;
    const { toXy, toLatLng } = projector(first);
    const xy = line.map(toXy);
    const found: Xy[][] = [];
    for (const [end, fromEnd] of [
      [last, [...xy].reverse()],
      [first, xy],
    ] as const) {
      const link = linkFromEnd(fromEnd, cfg);
      const start = fromEnd[0];
      if (!start || !link || !leavesHole(link.ring, cfg)) continue;
      const pair = [start, link.at];
      if (found.some((other) => sameLink(other, pair, cfg.closeM))) continue;
      found.push(pair);
      links.push([end, toLatLng(link.at)]);
    }
  }
  return links;
}
