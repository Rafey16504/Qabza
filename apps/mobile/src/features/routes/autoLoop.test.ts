import { routeMaxLengthM } from '@qabza/shared';
import { describe, expect, it, vi } from 'vitest';

import { haversineM } from '@/features/activity/stats';
import type { LatLng } from '@/features/map/types';

import {
  buildLoop,
  candidateBearings,
  loopWaypoints,
  offsetPoint,
  pickLoop,
  stepTarget,
  type LoopCandidate,
} from './autoLoop';
import { lineDistanceM } from './routeDraft';
import { autoLoopConfig } from './routesConfig';
import type { RouteProjection } from './routesApi';
import { RoutingError } from './routing';

const start: LatLng = { latitude: 31.5497, longitude: 74.3436 };
const metres = (a: LatLng, b: LatLng) =>
  haversineM({ lat: a.latitude, lng: a.longitude }, { lat: b.latitude, lng: b.longitude });

const projection = (newM2: number, takenM2 = 0): RouteProjection => ({
  distanceM: 0,
  coveredM2: 0,
  newM2,
  takenM2,
  mineM2: 0,
  loopAreaM2: 0,
  loopClosed: true,
});
const candidate = (distanceM: number, p: RouteProjection | null = null): LoopCandidate => ({
  line: [start, start],
  distanceM,
  projection: p,
});

describe('offsetPoint', () => {
  it('moves the given distance in the given direction', () => {
    const east = offsetPoint(start, 1000, 90);
    expect(metres(start, east)).toBeCloseTo(1000, -1);
    expect(east.longitude).toBeGreaterThan(start.longitude);
    expect(offsetPoint(start, 500, 0).latitude).toBeGreaterThan(start.latitude);
  });
});

describe('loopWaypoints', () => {
  it('starts and ends at the start with three corners between', () => {
    const points = loopWaypoints(start, 5000, 45);
    expect(points).toHaveLength(5);
    expect(points[0]).toEqual(start);
    expect(points.at(-1)).toEqual(start);
  });

  it('makes a square whose length is the size over the detour factor', () => {
    const length = lineDistanceM(loopWaypoints(start, 5000, 200));
    expect(length).toBeCloseTo(5000 / autoLoopConfig.detourFactor, -1);
  });
});

describe('candidateBearings', () => {
  it('spreads the directions evenly from the seed', () => {
    expect(candidateBearings(30, 3)).toEqual([30, 150, 270]);
    expect(candidateBearings(300, 3)).toEqual([300, 60, 180]);
  });
});

describe('stepTarget', () => {
  it('steps by the type and stays within route limits', () => {
    expect(stepTarget(3000, 'walk', 1)).toBe(3500);
    expect(stepTarget(15000, 'cycle', -1)).toBe(12500);
    expect(stepTarget(1000, 'run', -1)).toBe(autoLoopConfig.minTargetM);
    expect(stepTarget(routeMaxLengthM, 'cycle', 1)).toBe(routeMaxLengthM);
  });
});

describe('pickLoop', () => {
  const loops = [
    candidate(5100, projection(100)),
    candidate(4800, projection(900, 300)),
    candidate(9000, projection(50_000)),
  ];

  it('takes the loop closest to the target by default', () => {
    expect(pickLoop(loops, 5000, false)?.distanceM).toBe(5100);
  });

  it('prefers the most new + taken land among loops near the target', () => {
    expect(pickLoop(loops, 5000, true)?.distanceM).toBe(4800);
  });

  it('falls back to every loop when none is near the target', () => {
    expect(
      pickLoop([candidate(9000, projection(1)), candidate(500, projection(2))], 5000, true)
        ?.distanceM,
    ).toBe(500);
  });

  it('breaks a tie in land by distance, and offers nothing from nothing', () => {
    const tie = [candidate(5600, projection(10)), candidate(5050, projection(10))];
    expect(pickLoop(tie, 5000, true)?.distanceM).toBe(5050);
    expect(pickLoop([], 5000, true)).toBeNull();
  });
});

describe('buildLoop', () => {
  // A fake router that walks straight between the waypoints: the first square comes out short by the detour factor,
  // so every candidate is resized once.
  const straightPath = vi.fn((points: LatLng[]) => Promise.resolve(points));

  it('resizes a short first path once and projects only the chosen loop', async () => {
    straightPath.mockClear();
    const project = vi.fn(() => Promise.resolve(projection(10)));
    const loop = await buildLoop(
      { path: straightPath, project },
      { start, targetM: 4000, preferNewLand: false, seedDeg: 0 },
    );
    expect(straightPath).toHaveBeenCalledTimes(autoLoopConfig.candidatesPerBuild * 2);
    expect(project).toHaveBeenCalledTimes(1);
    expect(loop.distanceM).toBeCloseTo(4000, -1);
    expect(loop.line[0]).toEqual(start);
    expect(loop.projection?.newM2).toBe(10);
  });

  it('projects every candidate when preferring new land and keeps the best', async () => {
    let call = 0;
    const project = vi.fn(() => {
      call += 1;
      return Promise.resolve(projection(call === 2 ? 500 : 5));
    });
    const loop = await buildLoop(
      { path: straightPath, project },
      { start, targetM: 4000, preferNewLand: true, seedDeg: 10 },
    );
    expect(project).toHaveBeenCalledTimes(autoLoopConfig.candidatesPerBuild);
    expect(loop.projection?.newM2).toBe(500);
  });

  it('still offers a loop when its projection fails', async () => {
    const loop = await buildLoop(
      { path: straightPath, project: () => Promise.reject(new Error('down')) },
      { start, targetM: 4000, preferNewLand: true, seedDeg: 0 },
    );
    expect(loop.projection).toBeNull();
  });

  it('says why when no candidate can be routed', async () => {
    const project = () => Promise.resolve(projection(0));
    await expect(
      buildLoop(
        { path: () => Promise.reject(new RoutingError('noRoute')), project },
        { start, targetM: 4000, preferNewLand: false, seedDeg: 0 },
      ),
    ).rejects.toMatchObject({ reason: 'noRoute' });
    await expect(
      buildLoop(
        { path: () => Promise.reject(new RoutingError('unavailable')), project },
        { start, targetM: 4000, preferNewLand: false, seedDeg: 0 },
      ),
    ).rejects.toMatchObject({ reason: 'unavailable' });
  });
});
