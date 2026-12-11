import type { ActivityType } from '@qabza/shared';

import { cellKey, forCellsNearSegment, parseKey, project, type XY } from './claimGrid';
import { createLandFence, type FenceResult } from './landFence';
import { findLoops, type Loop } from './loopDetect';
import { recorderConfig } from './recorderConfig';
import type { StatPoint } from './stats';
import { continuesTrail, plausibleStep } from './trailJoin';
import { createTrailTouch, type TrailTouch } from './trailTouch';

// The live "claim estimate": roughly what the server's capture_area would claim (game-design.md §2), counted on the
// same kind of grid (10 m cells in EPSG:6933). Loops earn what they enclose (cells at least 25 % inside, about);
// corridor cells count when their centre is inside;
// trail on a loop earns no corridor; other trail keeps its corridor, tail ends linked to the loop; the player's own
// privacy zones are left out; the trail also closes loops against the player's own land (step 44, landFence.ts). It
// is only an estimate, shown as one: the server decides (anti-cheat, contests and its
// exact geometry are not in it).

const jitterRadiusM = (accuracyM: number) =>
  Math.min(Math.max(accuracyM, recorderConfig.jitterMinRadiusM), recorderConfig.jitterMaxRadiusM);

/** A loop the trail just closed (once per loop: laps of the same track don't repeat it). It counts in the estimate as
 * soon as capture would close it (20 m), but is closed for the player only when the trail is back on its line or their
 * land (loopTouchDistanceM), crosses it, or they stop. */
export interface ClosedLoop {
  areaM2: number;
}

/** A privacy zone as the estimate needs it. */
export interface EstimateZone {
  center: { latitude: number; longitude: number };
  radiusM: number;
}

export interface ClaimEstimator {
  /** Feeds fixes in recorded order (only new ones each time); returns the loops these fixes closed. */
  add: (points: readonly StatPoint[]) => ClosedLoop[];
  /** Runs a loop or land-fence search that `add` held back (it searches at most every estimateLoopCheckEveryS of fix
   * time, so a loop closed just before the fixes stop, as at a pause, would wait for a fix that never comes).
   * `stopped` = the player paused or finished: loops whose gap is still open are closed by that. Fixes that only went
   * quiet (no signal) don't stop anything. */
  flush: (stopped: boolean) => ClosedLoop[];
  areaM2: () => number;
  /** Metres still to cover before anything counts (the estimate is 0 until then), or null once it does. */
  startsInM: () => number | null;
  /** The player's privacy zones: cells inside them aren't counted. */
  setZones: (zones: readonly EstimateZone[]) => void;
  /** The player's own cells around them: the trail closes loops against them too (step 44). */
  setLand: (cells: ReadonlySet<string>) => void;
  /** The last counted fix, or null before the first. */
  position: () => { lat: number; lng: number } | null;
}

/** One cleaned piece of trail (pieces break where a pause or gap isn't joined): loops come from one piece at a time. */
interface Piece {
  /** Band cells (within half the closing distance of the line) → trail length when first covered. */
  band: Map<string, number>;
  /** Cells the line runs through or just misses (centre within onLineM of it). */
  onLine: Set<string>;
  lengthM: number;
  loops: Loop[];
  /** Where the trail came back to its own line (what closes a loop for the player). */
  touch: TrailTouch;
  /** The trail came back near itself since the last loop search. */
  pending: boolean;
  /** The band gained cells since the last loop search (no new band cell, no new or changed hole). */
  grew: boolean;
  /** Where the piece starts and (so far) ends: ends near the player's land are linked to it. */
  start: XY;
  end: XY;
}

const cell = recorderConfig.estimateCellSizeM;
const half = recorderConfig.estimateCorridorHalfWidthM;
const closeHalf = recorderConfig.estimateLoopCloseDistanceM / 2;
// Loop cells are sampled by centre, which lies from a quarter cell outside the loop to three quarters inside: "within
// closeHalf of the loop" is measured to cell centres plus the middle of that.
const onLoopM = closeHalf + cell / 4;
const growM = closeHalf + cell / 4;
// A loop takes cells at least 25 % inside it: centres up to about this far outside the line.
const onLineM = cell / 4;
const touchM = recorderConfig.loopTouchDistanceM;
// An area with at least this share of its cells in one already announced is the same loop again (another lap); loops
// that only meet at a corner or along a side are new.
const sameLoopShare = 0.25;
const sampleStepM = 2;
// A sample this much past onLoopM is a tail end: it is joined to the loop.
const linkSlackM = sampleStepM + 1;
const joinM = recorderConfig.pauseJoinDistanceM;
const fenceOffLandM = 20;
// Coming back, the trail is "near" the land from joinM + half out; a fence only closes once the trail end is within the
// link distance or its corridor touches the land, so searches go on for this far along the land after the return.
const fenceRetryM = joinM + half + cell;
const noFence: FenceResult = { holes: [], links: new Set() };

/**
 * Counts grid cells like private.clean_trail + capture_area: it skips inaccurate fixes, bridges a pause or gap only
 * when resumed close by (trailJoin.ts), draws no line across an impossible jump (one jumped fix is dropped when the
 * next is reachable from the fix before), ignores fixes within their accuracy
 * of the last counted one (standing jitter) and shows 0 until the counted trail reaches minClaimDistanceM. Loops are
 * searched for only when the trail returns near ground it covered earlier, at most every estimateLoopCheckEveryS.
 */
export function createClaimEstimator(type: ActivityType): ClaimEstimator {
  type Projected = StatPoint & XY;
  // `previous` is the last accurate fix (where a pause or gap is judged from); `kept` the last one the line runs to.
  let previous: Projected | null = null;
  let kept: Projected | null = null;
  // A fix whose step in was too fast, until the next fix decides whether it was one GPS jump (dropped).
  let held: { fix: Projected; accuracyM: number } | null = null;
  let movedM = 0;
  const pieces: Piece[] = [];
  let loopCells = new Set<string>();
  let tailCells = new Set<string>();
  // Trail samples by cell, deduplicated: the tail corridor is rebuilt from them when loops change, so a rebuild costs
  // what the ground covered costs, not how long the activity ran.
  const samples = new Map<string, XY[]>();
  const announced = new Set<string>();
  let zones: { x: number; y: number; r: number }[] = [];
  let lastCheckMs = -Infinity;
  let cachedAreaM2: number | null = null;
  let events: ClosedLoop[] = [];
  const fence = createLandFence({
    cellM: cell,
    halfWidthM: half,
    joinM,
    reachM: recorderConfig.estimateFenceReachM,
  });
  let fenced = noFence;
  // The trail came back to the land after at least fenceOffLandM off it, since the last fence search (only then can a
  // new hole close: walking along or over the land encloses nothing new).
  let landTouched = false;
  let offLandM = 0;
  // Metres walked near the land since the trail came back to it (null: not just back).
  let backOnLandM: number | null = null;
  let lastFenceMs = -Infinity;
  // The trail is back on the land (within touchM of it) since it last left: what closes a fence for the player.
  let reachedLand = false;
  // Something to announce may have changed since the last look / since the player stopped.
  let unsettled = false;
  let stopAnnounced = false;

  const inZone = (key: string) => {
    if (zones.length === 0) return false;
    const [cx, cy] = parseKey(key);
    const x = (cx + 0.5) * cell;
    const y = (cy + 0.5) * cell;
    return zones.some((z) => Math.hypot(x - z.x, y - z.y) <= z.r);
  };

  /** The nearest loop cell centre within `radiusM` of `p`, or null. */
  const nearestLoop = (p: XY, radiusM: number): XY | null => {
    const reach = Math.ceil(radiusM / cell);
    const px = Math.floor(p.x / cell);
    const py = Math.floor(p.y / cell);
    let best: XY | null = null;
    let bestD = radiusM;
    for (let cx = px - reach; cx <= px + reach; cx++) {
      for (let cy = py - reach; cy <= py + reach; cy++) {
        if (!loopCells.has(cellKey(cx, cy))) continue;
        const c = { x: (cx + 0.5) * cell, y: (cy + 0.5) * cell };
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d <= bestD) {
          bestD = d;
          best = c;
        }
      }
    }
    return best;
  };

  const coverTail = (a: XY, b: XY) => {
    forCellsNearSegment(a, b, half, cell, (cx, cy) => tailCells.add(cellKey(cx, cy)));
  };

  /** A trail sample's share of the tail corridor once loops exist: nothing on a loop; off it, its corridor, and a tail
   * end just off a loop is joined to it by its shortest line. */
  const tailFrom = (s: XY) => {
    if (nearestLoop(s, onLoopM) !== null) return;
    coverTail(s, s);
    const link = nearestLoop(s, onLoopM + linkSlackM);
    if (link !== null) coverTail(s, link);
  };

  /** Keeps a sample unless one within sampleStepM is already kept (laps over the same ground add almost none). */
  const addSample = (s: XY): boolean => {
    const key = cellKey(Math.floor(s.x / cell), Math.floor(s.y / cell));
    const list = samples.get(key);
    if (list === undefined) {
      samples.set(key, [s]);
      return true;
    }
    if (list.some((q) => Math.hypot(q.x - s.x, q.y - s.y) < sampleStepM)) return false;
    list.push(s);
    return true;
  };

  const reachLand = (p: XY) => {
    if (reachedLand || !fence.atLand(p, touchM)) return;
    reachedLand = true;
    unsettled = true;
  };

  /** Before any loop: the segment's exact corridor. After: the corridor of its samples off any loop. */
  const addTail = (a: XY, b: XY) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / sampleStepM));
    if (loopCells.size === 0) coverTail(a, b);
    for (let i = 1; i <= n; i++) {
      const s = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
      if (addSample(s) && loopCells.size > 0) tailFrom(s);
      if (fence.hasLand()) {
        reachLand(s);
        if (!fence.nearLand(s, joinM + half)) {
          offLandM += sampleStepM;
          if (offLandM >= fenceOffLandM) reachedLand = false;
        } else {
          if (offLandM >= fenceOffLandM) backOnLandM = 0;
          else if (backOnLandM !== null) backOnLandM += sampleStepM;
          if (backOnLandM !== null && backOnLandM <= fenceRetryM) landTouched = true;
          else backOnLandM = null;
          offLandM = 0;
        }
      }
    }
  };

  const searchLoops = (piece: Piece) => {
    piece.pending = false;
    piece.grew = false;
    piece.loops = findLoops(new Set(piece.band.keys()), piece.onLine, growM, cell);
    const next = new Set(pieces.flatMap((p) => p.loops.flatMap((loop) => [...loop.cells])));
    if (next.size !== loopCells.size || [...next].some((key) => !loopCells.has(key))) {
      loopCells = next;
      tailCells = new Set();
      for (const list of samples.values()) for (const sample of list) tailFrom(sample);
      cachedAreaM2 = null;
    }
    unsettled = true;
  };

  /** Queues a "loop closed" event for an area not announced before, once it is closed for the player. */
  const announce = (area: ReadonlySet<string>, closed: () => boolean) => {
    const cells = [...area];
    const repeated =
      cells.filter((key) => announced.has(key)).length >= cells.length * sameLoopShare;
    if (!repeated && !closed()) return;
    for (const key of cells) announced.add(key);
    const areaM2 = cells.filter((key) => !inZone(key)).length * cell * cell;
    if (!repeated && areaM2 > 0) events.push({ areaM2 });
  };

  /** Announces the loops and fenced areas that are closed by now; `stopped` closes the ones with a gap left. */
  const announceClosed = (stopped: boolean) => {
    unsettled = false;
    stopAnnounced = stopped;
    for (const piece of pieces) {
      for (const { cells, inside } of piece.loops) {
        announce(cells, () => stopped || piece.touch.closes(inside));
      }
    }
    for (const hole of fenced.holes) announce(hole, () => stopped || reachedLand);
  };

  const searchFence = () => {
    landTouched = false;
    fenced = fence.enclose(
      new Set([...loopCells, ...tailCells]),
      pieces.flatMap((p) => [p.start, p.end]),
    );
    cachedAreaM2 = null;
    unsettled = true;
  };

  const startPiece = (at: XY) => {
    const last = pieces.at(-1);
    if (last?.pending && last.grew) searchLoops(last);
    pieces.push({
      band: new Map(),
      onLine: new Set(),
      lengthM: 0,
      loops: [],
      touch: createTrailTouch({
        cellM: cell,
        touchM,
        minGapM: recorderConfig.estimateLoopRevisitGapM,
      }),
      pending: false,
      grew: false,
      start: at,
      end: at,
    });
  };

  const addSegment = (a: XY, b: XY, stepM: number) => {
    const piece = pieces.at(-1);
    if (!piece) return;
    piece.lengthM += stepM;
    piece.end = b;
    if (piece.touch.add(a, b)) unsettled = true;
    const at = piece.lengthM;
    forCellsNearSegment(a, b, closeHalf, cell, (cx, cy) => {
      const key = cellKey(cx, cy);
      const first = piece.band.get(key);
      if (first === undefined) {
        piece.band.set(key, at);
        piece.grew = true;
      } else if (first < at - recorderConfig.estimateLoopRevisitGapM) piece.pending = true;
    });
    forCellsNearSegment(a, b, onLineM, cell, (cx, cy) => piece.onLine.add(cellKey(cx, cy)));
    addTail(a, b);
    cachedAreaM2 = null;
  };

  /** Whether `b` is a step in the same segment that the type can make from `a`. */
  const sameSegmentStep = (a: Projected, b: Projected) =>
    a.segment === b.segment &&
    plausibleStep(Math.hypot(b.x - a.x, b.y - a.y), (b.tsMs - a.tsMs) / 1000, type);

  /** Adds an accurate fix to the line (a new piece where the trail doesn't continue). */
  const place = (projected: Projected, accuracyM: number) => {
    const continues =
      previous !== null &&
      continuesTrail(
        Math.hypot(projected.x - previous.x, projected.y - previous.y),
        (projected.tsMs - previous.tsMs) / 1000,
        previous.segment === projected.segment,
        type,
      );
    previous = projected;
    if (!continues || kept === null) {
      kept = projected;
      startPiece(projected);
      return;
    }
    const stepM = Math.hypot(projected.x - kept.x, projected.y - kept.y);
    if (stepM < jitterRadiusM(accuracyM)) {
      // Standing at the start adds no ground, but it is back there.
      if (pieces.at(-1)?.touch.look(kept, projected)) unsettled = true;
      reachLand(projected);
      return;
    }
    addSegment(kept, projected, stepM);
    movedM += stepM;
    kept = projected;
  };

  /** One GPS jump: a fix too fast from the last waits for the next, which drops it when it is a plausible step from the
   * fix before (no gap between), as private.clean_trail's hops; otherwise it is placed (and splits) as before. */
  const consider = (projected: Projected, accuracyM: number) => {
    if (held !== null) {
      const hop = held;
      held = null;
      const bridged =
        previous !== null &&
        projected.tsMs - previous.tsMs <= recorderConfig.gpsLostAfterMs &&
        sameSegmentStep(previous, projected);
      if (!bridged) place(hop.fix, hop.accuracyM);
    }
    if (
      previous !== null &&
      previous.segment === projected.segment &&
      !sameSegmentStep(previous, projected)
    ) {
      held = { fix: projected, accuracyM };
      return;
    }
    place(projected, accuracyM);
  };

  return {
    add: (points) => {
      events = [];
      for (const point of points) {
        if (point.accuracyM === null || point.accuracyM > recorderConfig.displayAccuracyCutoffM)
          continue;
        consider({ ...point, ...project(point) }, point.accuracyM);
      }
      const piece = pieces.at(-1);
      const lastMs = points.at(-1)?.tsMs;
      if (
        piece?.pending &&
        piece.grew &&
        lastMs !== undefined &&
        lastMs - lastCheckMs >= recorderConfig.estimateLoopCheckEveryS * 1000
      ) {
        lastCheckMs = lastMs;
        searchLoops(piece);
      }
      if (
        landTouched &&
        lastMs !== undefined &&
        lastMs - lastFenceMs >= recorderConfig.estimateLoopCheckEveryS * 1000
      ) {
        lastFenceMs = lastMs;
        searchFence();
      }
      if (points.length > 0) stopAnnounced = false;
      if (unsettled) announceClosed(false);
      return events;
    },
    flush: (stopped) => {
      events = [];
      const piece = pieces.at(-1);
      if (piece?.pending && piece.grew) searchLoops(piece);
      if (landTouched) searchFence();
      if (unsettled || (stopped && !stopAnnounced)) announceClosed(stopped);
      return events;
    },
    areaM2: () => {
      if (movedM < recorderConfig.minClaimDistanceM) return 0;
      if (cachedAreaM2 === null) {
        let count = 0;
        for (const key of loopCells) if (!inZone(key)) count++;
        for (const key of tailCells) if (!loopCells.has(key) && !inZone(key)) count++;
        const counted = (key: string) => loopCells.has(key) || tailCells.has(key) || inZone(key);
        for (const hole of fenced.holes) for (const key of hole) if (!counted(key)) count++;
        for (const key of fenced.links) {
          if (!counted(key) && !fenced.holes.some((h) => h.has(key))) count++;
        }
        cachedAreaM2 = count * cell * cell;
      }
      return cachedAreaM2;
    },
    startsInM: () => {
      const leftM = recorderConfig.minClaimDistanceM - movedM;
      return leftM > 0 ? Math.ceil(leftM) : null;
    },
    setZones: (next) => {
      zones = next.map((z) => {
        const c = project({ lat: z.center.latitude, lng: z.center.longitude });
        return { x: c.x, y: c.y, r: z.radiusM };
      });
      cachedAreaM2 = null;
    },
    setLand: (cells) => {
      fence.setLand(cells);
      fenced = noFence;
      landTouched = fence.hasLand() && kept !== null;
      cachedAreaM2 = null;
    },
    position: () => (kept === null ? null : { lat: kept.lat, lng: kept.lng }),
  };
}
