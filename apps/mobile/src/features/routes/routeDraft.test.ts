import { routeMaxPoints } from '@qabza/shared';
import { describe, expect, it } from 'vitest';

import type { LatLng } from '@/features/map/types';

import {
  addPoint,
  clear,
  draftLine,
  emptyHistory,
  isSnapped,
  lineDistanceM,
  redo,
  toPath,
  undo,
  type DraftHistory,
} from './routeDraft';

const p = (longitude: number, latitude = 31.5) => ({ latitude, longitude });

function add(history: DraftHistory, point: LatLng, leg: LatLng[] | null) {
  const next = addPoint(history, point, leg);
  if (typeof next === 'string') throw new Error(next);
  return next;
}

describe('drawing', () => {
  it('starts a line on the second tap, straight when not snapped', () => {
    const one = add(emptyHistory, p(74.3), null);
    expect(draftLine(one.present)).toEqual([]);
    const two = add(one, p(74.31), null);
    expect(draftLine(two.present)).toEqual([p(74.3), p(74.31)]);
    expect(isSnapped(two.present)).toBe(false);
    expect(lineDistanceM(draftLine(two.present))).toBeCloseTo(949, -1);
  });

  it('follows a snapped leg and moves the point to where the path reached', () => {
    const one = add(emptyHistory, p(74.3), null);
    const leg = [p(74.3), p(74.305, 31.501), p(74.3101)];
    const two = add(one, p(74.31), leg);
    expect(two.present.points.at(-1)).toEqual(p(74.3101));
    expect(draftLine(two.present)).toEqual(leg);
    expect(isSnapped(two.present)).toBe(true);
  });

  it('joins legs without repeating the shared point', () => {
    let h = add(emptyHistory, p(74.3), null);
    h = add(h, p(74.31), null);
    h = add(h, p(74.32), null);
    expect(draftLine(h.present)).toEqual([p(74.3), p(74.31), p(74.32)]);
    expect(toPath(draftLine(h.present))[0]).toEqual([74.3, 31.5]);
  });

  it('refuses a point past the length limit', () => {
    const one = add(emptyHistory, p(74.3), null);
    expect(addPoint(one, p(75), null)).toBe('tooLong');
  });

  it('refuses a snapped leg past the point limit', () => {
    const one = add(emptyHistory, p(74.3), null);
    const leg = Array.from({ length: routeMaxPoints + 1 }, (_, i) => p(74.3 + i * 1e-6));
    expect(addPoint(one, p(74.31), leg)).toBe('tooManyPoints');
  });
});

describe('undo, redo, clear', () => {
  it('undoes and redoes taps, and a new tap drops the redo stack', () => {
    let h = add(emptyHistory, p(74.3), null);
    h = add(h, p(74.31), null);
    h = undo(h);
    expect(h.present.points).toEqual([p(74.3)]);
    h = redo(h);
    expect(h.present.points).toHaveLength(2);
    h = undo(h);
    h = add(h, p(74.32), null);
    expect(h.future).toEqual([]);
    expect(redo(h)).toBe(h);
  });

  it('clear can be undone, and clearing nothing is a no-op', () => {
    expect(clear(emptyHistory)).toBe(emptyHistory);
    let h = add(emptyHistory, p(74.3), null);
    h = add(h, p(74.31), null);
    h = clear(h);
    expect(h.present.points).toEqual([]);
    expect(undo(h).present.points).toHaveLength(2);
  });

  it('undo with nothing to undo changes nothing', () => {
    expect(undo(emptyHistory)).toBe(emptyHistory);
  });
});
