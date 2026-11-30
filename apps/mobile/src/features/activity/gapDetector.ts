import { recorderConfig } from './recorderConfig';

export interface GpsWatch {
  recording: boolean;
  /** When the running stretch (start or last resume) began. */
  runStartedAtMs: number | null;
  /** When the screen last saw a new fix arrive in this run, or null if none has yet. */
  lastFixAtMs: number | null;
}

/** True while recording and no fix has arrived for gpsLostAfterMs (longer before the first fix of a run). */
export function isGpsLost(watch: GpsWatch, nowMs: number): boolean {
  if (!watch.recording || watch.runStartedAtMs === null) return false;
  if (watch.lastFixAtMs === null || watch.lastFixAtMs < watch.runStartedAtMs) {
    return nowMs - watch.runStartedAtMs > recorderConfig.firstFixGraceMs;
  }
  return nowMs - watch.lastFixAtMs > recorderConfig.gpsLostAfterMs;
}

export interface RuntimeHandover {
  /** Start of the running stretch (null while paused). */
  runStartedAtMs: number | null;
  /** Newest fix an earlier JS runtime stored before the latest runtime took over (null if none). */
  lastFixBeforeMs: number | null;
  /** First and newest fix of the latest runtime that stored fixes in this stretch (null if no fix at all). */
  resumedAtMs: number | null;
  lastFixMs: number | null;
}

/**
 * Launch check for an activity still marked recording. Returns when recording really stopped, or null if it never
 * did. A silence longer than interruptedAfterMs, either at a handover between JS runtimes (the app was killed and
 * expo-task-manager restarted the engine at launch) or since the newest fix, means the app was closed meanwhile.
 * A long silence inside one runtime is lost GPS, not an interruption, and isn't checked here.
 */
export function interruptedAt(run: RuntimeHandover, nowMs: number): number | null {
  const limitMs = recorderConfig.interruptedAfterMs;
  if (run.runStartedAtMs === null) return null;
  if (run.lastFixMs === null || run.resumedAtMs === null) {
    const silentMs = nowMs - run.runStartedAtMs;
    return silentMs > recorderConfig.firstFixGraceMs + limitMs ? run.runStartedAtMs : null;
  }
  if (run.lastFixBeforeMs !== null && run.resumedAtMs - run.lastFixBeforeMs > limitMs) {
    return run.lastFixBeforeMs;
  }
  return nowMs - run.lastFixMs > limitMs ? run.lastFixMs : null;
}

export interface TrailGap {
  fromTsMs: number;
  toTsMs: number;
  durationMs: number;
}

/** Stretches inside one segment with no fix for longer than thresholdMs. A pause (new segment) is not a gap. */
export function findGaps(
  points: readonly { segment: number; tsMs: number }[],
  thresholdMs: number = recorderConfig.gpsLostAfterMs,
): TrailGap[] {
  const gaps: TrailGap[] = [];
  let prev: { segment: number; tsMs: number } | undefined;
  for (const next of points) {
    if (prev?.segment === next.segment) {
      const durationMs = next.tsMs - prev.tsMs;
      if (durationMs > thresholdMs)
        gaps.push({ fromTsMs: prev.tsMs, toTsMs: next.tsMs, durationMs });
    }
    prev = next;
  }
  return gaps;
}
