import { describe, expect, it } from 'vitest';

import { buildRoutePath } from './routePath';
import { findTurns, turnKind } from './routeTurns';
import { route, toLatLng, type Xy } from './testRoutes';

function turnsOf(...corners: Xy[]) {
  const path = buildRoutePath(route(...corners), 20);
  if (!path) throw new Error('no path');
  return findTurns(path);
}

describe('turnKind', () => {
  it('names the turn by its size and side (positive = right)', () => {
    expect(turnKind(20)).toBeNull();
    expect(turnKind(-45)).toBe('slightLeft');
    expect(turnKind(90)).toBe('turnRight');
    expect(turnKind(-90)).toBe('turnLeft');
    expect(turnKind(150)).toBe('sharpRight');
    expect(turnKind(-175)).toBe('uTurn');
  });
});

describe('findTurns', () => {
  it('finds a right-angle corner where it is', () => {
    const turns = turnsOf([0, 0], [0, 300], [300, 300]);
    expect(turns).toHaveLength(1);
    expect(turns[0]?.kind).toBe('turnRight');
    expect(turns[0]?.alongM).toBeCloseTo(300, 0);
  });

  it('turns left the other way', () => {
    expect(turnsOf([0, 0], [0, 300], [-300, 300]).map((t) => t.kind)).toEqual(['turnLeft']);
  });

  it('keeps a gentle bend as no turn', () => {
    // 40° spread over 200 m in 10 m steps.
    const corners: Xy[] = [[0, 0]];
    let x = 0;
    let y = 0;
    for (let i = 1; i <= 20; i++) {
      const headingRad = (i * 2 * Math.PI) / 180;
      x += 10 * Math.sin(headingRad);
      y += 10 * Math.cos(headingRad);
      corners.push([x, y]);
    }
    expect(turnsOf(...corners)).toEqual([]);
  });

  it('counts a corner drawn as many close points (a routed street) once', () => {
    const corners: Xy[] = [
      [0, 0],
      [0, 290],
      [2, 296],
      [5, 299],
      [10, 300],
      [300, 300],
    ];
    const turns = turnsOf(...corners);
    expect(turns.map((t) => t.kind)).toEqual(['turnRight']);
  });

  it('finds the turnaround of an out-and-back', () => {
    expect(turnsOf([0, 0], [0, 200], [0, 0]).map((t) => t.kind)).toEqual(['uTurn']);
  });

  it('names slight and sharp turns', () => {
    const slight = turnsOf([0, 0], [0, 200], [-141, 341]);
    expect(slight.map((t) => t.kind)).toEqual(['slightLeft']);
    const sharp = turnsOf([0, 0], [0, 200], [100, 30]);
    expect(sharp.map((t) => t.kind)).toEqual(['sharpRight']);
  });

  it('joins drawn legs into one path, so a corner between legs is still a turn', () => {
    const path = buildRoutePath(
      [
        [toLatLng([0, 0]), toLatLng([0, 200])],
        [toLatLng([0, 200]), toLatLng([200, 200])],
      ],
      20,
    );
    expect(path && findTurns(path).map((t) => t.kind)).toEqual(['turnRight']);
  });

  it('gives a loop no turn at its start/finish', () => {
    const turns = turnsOf([0, 0], [0, 200], [200, 200], [200, 0], [0, 0]);
    expect(turns.map((t) => t.kind)).toEqual(['turnRight', 'turnRight', 'turnRight']);
  });
});
