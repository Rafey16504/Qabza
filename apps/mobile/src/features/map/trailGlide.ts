import type { LatLng } from './types';

// The recording's dot glides from fix to fix instead of jumping once a second (the screen reads new fixes from SQLite
// once a second, and phones deliver about one a second). It moves along the fixes that arrived, over the same time the
// follow camera takes, and the trail's end grows with it, so the dot always sits exactly on the line.

export interface TrailGlide {
  /** Which line of the trail (index) the dot is on; another line means a fresh start, so no glide. */
  lineIndex: number;
  /** The index in that line of the last fix the dot had passed when this glide began. */
  base: number;
  /** Where the dot was, then the fixes after `base` up to the newest. Path vertex k (k ≥ 1) is line[base + k]. */
  path: LatLng[];
  durationMs: number;
}

export interface GlidePoint {
  at: LatLng;
  /** The index in the line of the last fix the dot has passed. */
  reached: number;
  done: boolean;
}

// Degrees scaled by latitude: plenty for sharing out a second of walking along a few metres of line.
function stepLength(a: LatLng, b: LatLng): number {
  const dLng = (b.longitude - a.longitude) * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(b.latitude - a.latitude, dLng);
}

/** The point `fraction` (0–1) of the way along the path by length, and how many vertices after the first it passed. */
export function pointAlong(
  path: readonly LatLng[],
  fraction: number,
): { at: LatLng; passed: number } {
  const first = path[0];
  if (first === undefined) throw new Error('pointAlong needs a path');
  const lengths = path.slice(1).map((point, i) => stepLength(path[i] ?? point, point));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const last = path.length - 1;
  if (fraction >= 1 || total === 0) return { at: path[last] ?? first, passed: last };
  let left = Math.max(0, fraction) * total;
  for (let i = 0; i < lengths.length; i += 1) {
    const length = lengths[i] ?? 0;
    const from = path[i] ?? first;
    const to = path[i + 1] ?? from;
    if (left < length) {
      const share = left / length;
      return {
        at: {
          latitude: from.latitude + (to.latitude - from.latitude) * share,
          longitude: from.longitude + (to.longitude - from.longitude) * share,
        },
        passed: i,
      };
    }
    left -= length;
  }
  return { at: path[last] ?? first, passed: last };
}

function settled(trail: readonly LatLng[][]): TrailGlide | null {
  const line = trail.at(-1);
  const end = line?.at(-1);
  if (!line || !end) return null;
  return {
    lineIndex: trail.length - 1,
    base: line.length - 1,
    path: [end],
    durationMs: 0,
  };
}

/** Where the dot is `elapsedMs` into the glide. */
export function glidePoint(glide: TrailGlide, elapsedMs: number): GlidePoint {
  const fraction = glide.durationMs > 0 ? elapsedMs / glide.durationMs : 1;
  const { at, passed } = pointAlong(glide.path, fraction);
  return { at, reached: glide.base + passed, done: fraction >= 1 };
}

/**
 * The glide to run when the trail changes: from wherever the dot is now, along every fix it hasn't passed yet, to the
 * newest. A new line (or the first fix, or no motion wanted) starts settled on the trail's end.
 */
export function nextGlide(
  previous: TrailGlide | null,
  elapsedMs: number,
  trail: readonly LatLng[][],
  durationMs: number,
  maxFixes = Number.POSITIVE_INFINITY,
): TrailGlide | null {
  const line = trail.at(-1);
  if (!line?.length) return null;
  // Each case starts settled: reduced motion, the first fix, a new line, or a shorter trail (another activity).
  if (
    !previous ||
    durationMs <= 0 ||
    previous.lineIndex !== trail.length - 1 ||
    previous.base + previous.path.length > line.length
  ) {
    return settled(trail);
  }
  // No new fix (the screen re-rendered for something else): keep going, or the glide would stretch.
  if (previous.base + previous.path.length === line.length) return previous;
  const { at, reached } = glidePoint(previous, elapsedMs);
  const ahead = line.slice(reached + 1);
  if (ahead.length > maxFixes) return settled(trail);
  return {
    lineIndex: previous.lineIndex,
    base: reached,
    path: [at, ...ahead],
    durationMs,
  };
}

/** The trail as drawn while the dot glides: the last line only up to the last fix the dot has passed. */
export function trailUpTo(trail: readonly LatLng[][], reached: number): LatLng[][] {
  const line = trail.at(-1);
  if (!line) return [];
  return [...trail.slice(0, -1), line.slice(0, reached + 1)];
}
