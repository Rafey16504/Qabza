import { cellKey, forCellsNearSegment, parseKey, type XY } from './claimGrid';
import { findHoles } from './loopDetect';

// The phone's copy of private.land_enclosure (step 44) on the estimate's grid: the player's own cells within the fence
// reach of the trail, the trail's cells and a link from each trail end within the join distance of that land form a
// fence; its holes that the land alone didn't have are enclosed. Only an estimate: the land is what the phone fetched
// when the recording started (my_cells_near), the reach is a box, not a buffer.

export interface FenceResult {
  /** The enclosed areas, one cell set per hole. */
  holes: Set<string>[];
  /** Link cells touching an enclosed area. */
  links: Set<string>;
}

export interface LandFence {
  /** The player's own cells; resets what the land already enclosed. */
  setLand: (cells: ReadonlySet<string>) => void;
  hasLand: () => boolean;
  /** Whether a land cell centre lies within `radiusM` of `p`. */
  nearLand: (p: XY, radiusM: number) => boolean;
  /** Whether `p` is on the land or within `radiusM` of its edge. */
  atLand: (p: XY, radiusM: number) => boolean;
  /** What `trail` (the trail's cells) encloses with the land, `ends` = where trail pieces start and end. */
  enclose: (trail: ReadonlySet<string>, ends: readonly XY[]) => FenceResult;
}

export interface FenceConfig {
  cellM: number;
  halfWidthM: number;
  joinM: number;
  reachM: number;
}

const none: FenceResult = { holes: [], links: new Set() };

export function createLandFence({ cellM, halfWidthM, joinM, reachM }: FenceConfig): LandFence {
  let land: ReadonlySet<string> = new Set();
  let oldHoles = new Set<string>();

  /** The nearest land cell centre within `radiusM` of `p` (and not under it), or null. */
  const nearestLand = (p: XY, radiusM: number): XY | null => {
    const reach = Math.ceil(radiusM / cellM);
    const px = Math.floor(p.x / cellM);
    const py = Math.floor(p.y / cellM);
    if (land.has(cellKey(px, py))) return null;
    let best: XY | null = null;
    let bestD = radiusM;
    for (let cx = px - reach; cx <= px + reach; cx++) {
      for (let cy = py - reach; cy <= py + reach; cy++) {
        if (!land.has(cellKey(cx, cy))) continue;
        const c = { x: (cx + 0.5) * cellM, y: (cy + 0.5) * cellM };
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d <= bestD) {
          bestD = d;
          best = c;
        }
      }
    }
    return best;
  };

  return {
    setLand: (cells) => {
      land = cells;
      oldHoles = new Set(findHoles(cells).flatMap((hole) => hole.map(([x, y]) => cellKey(x, y))));
    },
    hasLand: () => land.size > 0,
    nearLand: (p, radiusM) =>
      land.has(cellKey(Math.floor(p.x / cellM), Math.floor(p.y / cellM))) ||
      nearestLand(p, radiusM) !== null,
    atLand: (p, radiusM) => {
      for (let cx = Math.floor((p.x - radiusM) / cellM); cx * cellM <= p.x + radiusM; cx++) {
        for (let cy = Math.floor((p.y - radiusM) / cellM); cy * cellM <= p.y + radiusM; cy++) {
          if (!land.has(cellKey(cx, cy))) continue;
          const dx = Math.max(cx * cellM - p.x, 0, p.x - (cx + 1) * cellM);
          const dy = Math.max(cy * cellM - p.y, 0, p.y - (cy + 1) * cellM);
          if (Math.hypot(dx, dy) <= radiusM) return true;
        }
      }
      return false;
    },
    enclose: (trail, ends) => {
      if (land.size === 0 || trail.size === 0) return none;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const key of trail) {
        const [cx, cy] = parseKey(key);
        minX = Math.min(minX, cx);
        maxX = Math.max(maxX, cx);
        minY = Math.min(minY, cy);
        maxY = Math.max(maxY, cy);
      }
      const pad = Math.ceil(reachM / cellM);
      const fence = new Set(trail);
      for (const key of land) {
        const [cx, cy] = parseKey(key);
        if (cx >= minX - pad && cx <= maxX + pad && cy >= minY - pad && cy <= maxY + pad) {
          fence.add(key);
        }
      }
      const linkCells: string[][] = [];
      for (const end of ends) {
        const to = nearestLand(end, joinM);
        if (to === null) continue;
        const cells: string[] = [];
        forCellsNearSegment(end, to, halfWidthM, cellM, (cx, cy) => cells.push(cellKey(cx, cy)));
        for (const key of cells) fence.add(key);
        linkCells.push(cells);
      }

      const holes: Set<string>[] = [];
      for (const hole of findHoles(fence)) {
        const cells = new Set<string>();
        for (const [x, y] of hole) {
          const key = cellKey(x, y);
          if (!oldHoles.has(key)) cells.add(key);
        }
        if (cells.size > 0) holes.push(cells);
      }
      if (holes.length === 0) return none;

      const touches = (key: string) => {
        const [cx, cy] = parseKey(key);
        return holes.some(
          (h) =>
            h.has(cellKey(cx + 1, cy)) ||
            h.has(cellKey(cx - 1, cy)) ||
            h.has(cellKey(cx, cy + 1)) ||
            h.has(cellKey(cx, cy - 1)),
        );
      };
      const links = new Set<string>();
      for (const cells of linkCells) {
        if (cells.some(touches)) {
          for (const key of cells) if (!trail.has(key) && !land.has(key)) links.add(key);
        }
      }
      return { holes, links };
    },
  };
}
