import type { ActivityType } from '@qabza/shared';

import type { LatLng } from '@/features/map/types';

import { recorderConfig } from './recorderConfig';
import { haversineM, jitterRadiusM, type StatPoint } from './stats';

// When the live trail runs on from one fix to the next: the phone's copy of the server's join rule (private.clean_trail,
// game-design.md §2). A pause (new segment) or a gap without fixes is bridged only when the player resumed within
// pauseJoinDistanceM of where they stopped; a step faster than the type allows is never bridged (but one fast fix is
// dropped when the next fix is a plausible step from the fix before it: claimEstimate.ts holds it). The server also
// refuses to join across fixes it drops as cheating (vehicle travel, mocked fixes); the phone can't see those, which
// is one more reason the live number is only an estimate.

/** Whether moving `stepM` metres in `dtS` seconds is possible for the type (the server's private.step_ok speed test). */
export function plausibleStep(stepM: number, dtS: number, type: ActivityType): boolean {
  return dtS > 0 && stepM / dtS <= recorderConfig.maxPlausibleSpeedMps[type];
}

/** Whether a fix `stepM` metres and `dtS` seconds after the previous one continues the same line. */
export function continuesTrail(
  stepM: number,
  dtS: number,
  sameSegment: boolean,
  type: ActivityType,
): boolean {
  if (!plausibleStep(stepM, dtS, type)) return false;
  const broken = !sameSegment || dtS * 1000 > recorderConfig.gpsLostAfterMs;
  return !broken || stepM <= recorderConfig.pauseJoinDistanceM;
}

/**
 * The fixes worth drawing: standing jitter (a fix within jitterRadiusM of the last drawn one) is left out, so a phone
 * lying still doesn't scribble a line or drag its dot around. Each start, resume or gap draws its first fix.
 */
export function steadyFixes(points: readonly StatPoint[]): StatPoint[] {
  const steady: StatPoint[] = [];
  let last: StatPoint | undefined;
  let previous: StatPoint | undefined;
  for (const point of points) {
    const continues =
      previous?.segment === point.segment &&
      point.tsMs - previous.tsMs <= recorderConfig.gpsLostAfterMs;
    previous = point;
    if (continues && last && haversineM(last, point) < jitterRadiusM(point.accuracyM)) continue;
    steady.push(point);
    last = point;
  }
  return steady;
}

/**
 * The trail as the lines to draw: split only where a pause or gap isn't joined (resumed too far away). Every steady
 * fix is drawn, inaccurate ones too, so the player sees where they went; speed is not checked here.
 */
export function trailLines(points: readonly StatPoint[]): LatLng[][] {
  const lines: LatLng[][] = [];
  let prev: StatPoint | undefined;
  for (const point of steadyFixes(points)) {
    const at = { latitude: point.lat, longitude: point.lng };
    const broken =
      prev !== undefined &&
      (prev.segment !== point.segment || point.tsMs - prev.tsMs > recorderConfig.gpsLostAfterMs);
    const current = lines.at(-1);
    if (
      current === undefined ||
      (broken && prev && haversineM(prev, point) > recorderConfig.pauseJoinDistanceM)
    ) {
      lines.push([at]);
    } else {
      current.push(at);
    }
    prev = point;
  }
  return lines;
}

/**
 * Where the live trail ends, for the map's dot and follow camera; null unless recording with a fix since the last
 * start or resume (a paused player may walk off: then the map shows the phone's own location).
 */
export function trailTip(
  points: readonly StatPoint[],
  activity: { status: string; segment: number } | null,
): LatLng | null {
  const last = steadyFixes(points).at(-1);
  if (activity?.status !== 'recording' || last?.segment !== activity.segment) return null;
  return { latitude: last.lat, longitude: last.lng };
}
