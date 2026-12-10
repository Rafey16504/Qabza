import { cellKey, parseKey } from './claimGrid';

// The phone's copy of private.line_loops on the estimate's grid: the trail is widened into a band (cells within half
// the loop closing distance of it); every hole of that band is an enclosed area, grown back by the same distance.
// Holes come from a flood fill of the band's bounding box from its edge: whatever the fill can't reach is enclosed
// (findHoles, also used by the land fence).

/** One enclosed area as the cells it would claim. */
export type LoopCells = Set<string>;

const neighbours = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The holes of a set of blocked cells, each as its cells' [cx, cy]: what a fill from outside their box can't reach. */
export function findHoles(blocked: ReadonlySet<string>): [number, number][][] {
  if (blocked.size === 0) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const key of blocked) {
    const [cx, cy] = parseKey(key);
    minX = Math.min(minX, cx);
    maxX = Math.max(maxX, cx);
    minY = Math.min(minY, cy);
    maxY = Math.max(maxY, cy);
  }
  // One free row around the box so the fill starts outside everything.
  minX -= 1;
  minY -= 1;
  maxX += 1;
  maxY += 1;
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  // 0 = free, 1 = blocked, 2 = reached from outside or already in a hole.
  const grid = new Uint8Array(width * height);
  for (const key of blocked) {
    const [cx, cy] = parseKey(key);
    grid[(cy - minY) * width + (cx - minX)] = 1;
  }

  const fill = (start: number, cells?: number[]) => {
    const stack = [start];
    grid[start] = 2;
    while (stack.length > 0) {
      const at = stack.pop() ?? 0;
      cells?.push(at);
      const x = at % width;
      const y = (at - x) / width;
      for (const [dx, dy] of neighbours) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (grid[next] !== 0) continue;
        grid[next] = 2;
        stack.push(next);
      }
    }
  };
  // Diagonal steps don't leak: two blocked cells meeting at a corner seal, as the server's polygons do.
  fill(0);

  const holes: [number, number][][] = [];
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 0) continue;
    const at: number[] = [];
    fill(i, at);
    holes.push(at.map((j) => [(j % width) + minX, Math.floor(j / width) + minY]));
  }
  return holes;
}

/**
 * The loops a band encloses, one cell set per hole. `growM` is how far each hole grows back towards the line: the
 * band's half-width, plus a quarter cell because hole cells are sampled by their centres (a hole's outer cells sit up
 * to half a cell inside its true edge).
 */
export function findLoops(band: ReadonlySet<string>, growM: number, cellM: number): LoopCells[] {
  const reach = Math.ceil(growM / cellM);
  return findHoles(band).map((hole) => {
    const cells: LoopCells = new Set();
    for (const [hx, hy] of hole) {
      for (let dx = -reach; dx <= reach; dx++) {
        for (let dy = -reach; dy <= reach; dy++) {
          if (Math.hypot(dx, dy) * cellM <= growM) cells.add(cellKey(hx + dx, hy + dy));
        }
      }
    }
    return cells;
  });
}
