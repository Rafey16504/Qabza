import { recorderConfig } from './recorderConfig';
import { haversineM, type StatPoint } from './stats';

/**
 * Whether the "Start moving" chip shows: recording for a full window, and the usable fixes of the last
 * stationaryWindowMs (current segment) stayed within stationaryMaxMoveM of each other's start. No fixes at all is the
 * GPS banner's job, not this one.
 */
export function isStationary(
  points: readonly StatPoint[],
  state: { recording: boolean; segment: number; runStartedAtMs: number | null },
  nowMs: number,
): boolean {
  if (!state.recording || state.runStartedAtMs === null) return false;
  if (nowMs - state.runStartedAtMs < recorderConfig.stationaryWindowMs) return false;
  const sinceMs = nowMs - recorderConfig.stationaryWindowMs;
  const recent: StatPoint[] = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const point = points[i];
    if (point === undefined || point.tsMs < sinceMs) break;
    if (
      point.segment === state.segment &&
      point.accuracyM !== null &&
      point.accuracyM <= recorderConfig.displayAccuracyCutoffM
    ) {
      recent.push(point);
    }
  }
  const first = recent.at(-1);
  if (first === undefined || recent.length < 2) return false;
  return recent.every((p) => haversineM(first, p) < recorderConfig.stationaryMaxMoveM);
}
