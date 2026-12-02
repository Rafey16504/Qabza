import { routeMaxLengthM, routeMaxPoints, type RoutePosition } from '@qabza/shared';

import { haversineM } from '@/features/activity/stats';
import type { LatLng } from '@/features/map/types';

// The route being drawn, as plain data with undo / redo. Each tap adds a waypoint and the leg that reaches it from the
// previous one (snapped to paths, or a straight line). Pure, so the drawing rules are unit-tested.

export interface RouteDraft {
  /** The tapped points, in order (a snapped point sits where the path reached it). */
  points: LatLng[];
  /** legs[i] runs from points[i] to points[i + 1], both ends included. */
  legs: LatLng[][];
  /** Whether each leg was snapped to paths (false = straight line). */
  snappedLegs: boolean[];
}

export interface DraftHistory {
  present: RouteDraft;
  past: RouteDraft[];
  future: RouteDraft[];
}

export const emptyDraft: RouteDraft = { points: [], legs: [], snappedLegs: [] };
export const emptyHistory: DraftHistory = { present: emptyDraft, past: [], future: [] };

/** Why a point was not added. */
export type AddRefusal = 'tooManyPoints' | 'tooLong';

function commit(history: DraftHistory, next: RouteDraft): DraftHistory {
  return { present: next, past: [...history.past, history.present], future: [] };
}

/**
 * Adds a tapped point. `snappedLeg` is the path from the last point to it when snapping worked (null: a straight
 * leg). Refuses a point that would take the line past the server's limits.
 */
export function addPoint(
  history: DraftHistory,
  point: LatLng,
  snappedLeg: LatLng[] | null,
): DraftHistory | AddRefusal {
  const { present } = history;
  const last = present.points.at(-1);
  if (!last) return commit(history, { ...present, points: [point] });
  const leg = snappedLeg && snappedLeg.length >= 2 ? snappedLeg : [last, point];
  const next: RouteDraft = {
    points: [...present.points, leg.at(-1) ?? point],
    legs: [...present.legs, leg],
    snappedLegs: [...present.snappedLegs, snappedLeg !== null && snappedLeg.length >= 2],
  };
  const line = draftLine(next);
  if (line.length > routeMaxPoints) return 'tooManyPoints';
  if (lineDistanceM(line) > routeMaxLengthM) return 'tooLong';
  return commit(history, next);
}

export function undo(history: DraftHistory): DraftHistory {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    present: previous,
    past: history.past.slice(0, -1),
    future: [history.present, ...history.future],
  };
}

export function redo(history: DraftHistory): DraftHistory {
  const [next, ...rest] = history.future;
  if (!next) return history;
  return { present: next, past: [...history.past, history.present], future: rest };
}

/** Clears the drawing; undo brings it back. */
export function clear(history: DraftHistory): DraftHistory {
  return history.present.points.length === 0 ? history : commit(history, emptyDraft);
}

const samePoint = (a: LatLng, b: LatLng) =>
  a.latitude === b.latitude && a.longitude === b.longitude;

/** The whole planned line: the legs joined, without repeating the point where two legs meet. */
export function draftLine(draft: RouteDraft): LatLng[] {
  const line: LatLng[] = [];
  for (const leg of draft.legs) {
    for (const point of leg) {
      const last = line.at(-1);
      if (!last || !samePoint(last, point)) line.push(point);
    }
  }
  return line;
}

export function lineDistanceM(line: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < line.length; i += 1) {
    const a = line[i - 1];
    const b = line[i];
    if (a && b) {
      total += haversineM(
        { lat: a.latitude, lng: a.longitude },
        { lat: b.latitude, lng: b.longitude },
      );
    }
  }
  return total;
}

/** The route counts as snapped when any leg follows paths. */
export function isSnapped(draft: RouteDraft): boolean {
  return draft.snappedLegs.some(Boolean);
}

/** The line as the server takes it: [lng, lat] pairs. */
export function toPath(line: LatLng[]): RoutePosition[] {
  return line.map(({ longitude, latitude }) => [longitude, latitude]);
}
