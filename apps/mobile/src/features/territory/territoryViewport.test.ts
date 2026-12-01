import { describe, expect, it } from 'vitest';

import type { MapViewport } from '@/features/map/types';

import { needsRefetch } from './territoryViewport';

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
