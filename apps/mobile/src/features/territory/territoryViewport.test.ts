import { describe, expect, it } from 'vitest';

import type { MapViewport } from '@/features/map/types';

import { needsRefetch, prefetchViewport } from './territoryViewport';

const fetched: MapViewport = { west: 74.3, south: 31.5, east: 74.34, north: 31.54, zoom: 14 };
const shift = (dLng: number, dLat: number, zoom = 14): MapViewport => ({
  west: fetched.west + dLng,
  east: fetched.east + dLng,
  south: fetched.south + dLat,
  north: fetched.north + dLat,
  zoom,
});

describe('needsRefetch', () => {
  it('fetches the first time', () => {
    expect(needsRefetch(null, fetched)).toBe(true);
  });

  it('skips small moves that stay inside the fetched margin', () => {
    expect(needsRefetch(fetched, shift(0.005, -0.005))).toBe(false);
    expect(needsRefetch(fetched, shift(0.009, 0))).toBe(false);
  });

  it('fetches once the view leaves the fetched area', () => {
    expect(needsRefetch(fetched, shift(0.011, 0))).toBe(true);
    expect(needsRefetch(fetched, shift(0, -0.02))).toBe(true);
  });

  it('fetches on a real zoom change, not a nudge', () => {
    expect(needsRefetch(fetched, shift(0, 0, 14.5))).toBe(false);
    expect(needsRefetch(fetched, shift(0, 0, 15))).toBe(true);
    expect(needsRefetch(fetched, shift(0, 0, 13))).toBe(true);
  });
});

describe('prefetchViewport', () => {
  const view: MapViewport = { west: 74.3, south: 31.5, east: 74.31, north: 31.52, zoom: 16 };

  it('grows the view by the share on every side and keeps the zoom', () => {
    const grown = prefetchViewport(view, 0.5);
    expect(grown.west).toBeCloseTo(74.295);
    expect(grown.east).toBeCloseTo(74.315);
    expect(grown.south).toBeCloseTo(31.49);
    expect(grown.north).toBeCloseTo(31.53);
    expect(grown.zoom).toBe(16);
  });

  it('refetches after about a view width of travel instead of a quarter', () => {
    const grown = prefetchViewport(view, 0.5);
    const walked = (share: number): MapViewport => ({
      ...view,
      west: view.west + 0.01 * share,
      east: view.east + 0.01 * share,
    });
    expect(needsRefetch(view, walked(0.3))).toBe(true);
    expect(needsRefetch(grown, walked(0.9))).toBe(false);
    expect(needsRefetch(grown, walked(1.1))).toBe(true);
  });

  it('leaves a wide view alone so it stays under the server limit', () => {
    expect(prefetchViewport({ ...view, zoom: 12.5 }, 0.5)).toEqual({ ...view, zoom: 12.5 });
    expect(prefetchViewport(view, 0)).toBe(view);
  });
});
