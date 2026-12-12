import { describe, expect, it } from 'vitest';

import type { LatLng } from '@/features/map/types';

import { closingLinks } from './closingLinks';
import { haversineM } from './stats';

// Fixtures in metres east / north of a made-up origin, a point every 5 m.
const origin = { latitude: 10, longitude: 20 };
const at = (eastM: number, northM: number): LatLng => ({
  latitude: origin.latitude + northM / 110_574,
  longitude: origin.longitude + eastM / (111_320 * Math.cos((origin.latitude * Math.PI) / 180)),
});
function path(...corners: [number, number][]): LatLng[] {
  const points: LatLng[] = [];
  corners.forEach(([e, n], i) => {
    const next = corners[i + 1];
    if (!next) {
      points.push(at(e, n));
      return;
    }
    const steps = Math.max(1, Math.round(Math.hypot(next[0] - e, next[1] - n) / 5));
    for (let s = 0; s < steps; s++) {
      points.push(at(e + ((next[0] - e) * s) / steps, n + ((next[1] - n) * s) / steps));
    }
  });
  return points;
}
const lengthM = (link: LatLng[]) => {
  const [a, b] = link;
  return a && b
    ? haversineM({ lat: a.latitude, lng: a.longitude }, { lat: b.latitude, lng: b.longitude })
    : 0;
};

describe('closingLinks', () => {
  it('links a loop that stops 10 m short of its start, once, from the trail end', () => {
    const square = path([0, 0], [100, 0], [100, 100], [0, 100], [0, 10]);
    const links = closingLinks([square]);
    expect(links).toHaveLength(1);
    expect(links[0]?.[0]).toEqual(square.at(-1));
    expect(lengthM(links[0] ?? [])).toBeCloseTo(10, 0);
  });

  it('draws nothing when the loop ends on its start', () => {
    expect(closingLinks([path([0, 0], [100, 0], [100, 100], [0, 100], [0, 0])])).toEqual([]);
  });

  it('draws nothing when the end is farther than the closing distance', () => {
    expect(closingLinks([path([0, 0], [100, 0], [100, 100], [0, 100], [0, 25])])).toEqual([]);
  });

  it('draws nothing for an out-and-back too narrow to leave a hole', () => {
    expect(closingLinks([path([0, 0], [80, 0], [80, 12], [5, 12])])).toEqual([]);
  });

  it('draws nothing near the end itself (a straight line)', () => {
    expect(closingLinks([path([0, 0], [300, 0])])).toEqual([]);
  });

  it('links a start that sits short of where the loop closes', () => {
    // Starts 12 m south of the square's corner; the end runs on 40 m west, too far to link.
    const trail = path([0, -12], [0, 100], [100, 100], [100, 0], [0, 0], [-40, 0]);
    const links = closingLinks([trail]);
    expect(links).toHaveLength(1);
    expect(links[0]?.[0]).toEqual(trail[0]);
    expect(lengthM(links[0] ?? [])).toBeCloseTo(12, 0);
  });

  it('joins a piece after a pause resumed nearby, linking from its end', () => {
    // The loop stops 17 m short, a pause, then 8 m more towards the start from 3 m away (the owner's walk).
    const loop = path([0, 0], [100, 0], [100, 100], [0, 100], [0, 17]);
    const after = path([3, 15], [3, 7]);
    const links = closingLinks([loop, after]);
    expect(links).toHaveLength(1);
    expect(links[0]?.[0]).toEqual(after.at(-1));
    expect(lengthM(links[0] ?? [])).toBeCloseTo(7, 0);
  });

  it('keeps pieces apart when the next starts farther than the pause join distance', () => {
    const a = path([0, 0], [100, 0], [100, 100]);
    const b = path([60, 105], [0, 100], [0, 10]);
    expect(closingLinks([a, b])).toEqual([]);
  });

  it('skips lines too short to close', () => {
    expect(closingLinks([[at(0, 0), at(5, 0)], []])).toEqual([]);
  });
});
