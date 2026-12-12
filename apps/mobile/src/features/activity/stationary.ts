import { recorderConfig } from './recorderConfig';
import { haversineM, jitterRadiusM, type StatPoint } from './stats';

/**
 * Whether the "Start moving" chip shows: recording for a full window, and the usable fixes of the last
 * stationaryWindowMs (current segment) stayed near their middle: within stationaryMaxMoveM, or the fix's jitter radius
 * when that is wider (Wi-Fi / cell fixes hop over 10 m while the phone lies still). No fixes at all is the GPS banner's
 * job, not this one.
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
  if (recent.length < 2) return false;
  const middle = {
    lat: recent.reduce((sum, p) => sum + p.lat, 0) / recent.length,
    lng: recent.reduce((sum, p) => sum + p.lng, 0) / recent.length,
  };
  return recent.every(
    (p) =>
      haversineM(middle, p) <
      Math.max(recorderConfig.stationaryMaxMoveM, jitterRadiusM(p.accuracyM)),
  );
}
