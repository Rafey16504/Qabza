import { describe, expect, it, vi } from 'vitest';

import { parseTerritoryRows } from './territoryApi';

const square = [
  [
    [
      [74.3, 31.5],
      [74.31, 31.5],
      [74.31, 31.51],
      [74.3, 31.5],
    ],
  ],
];
const row = (over: Record<string, unknown> = {}) => ({
  is_mine: false,
  display_name: 'Ayesha',
  total_area_m2: 12_500,
  geojson: { type: 'MultiPolygon', coordinates: square },
  ...over,
});

describe('parseTerritoryRows', () => {
  it('maps rows to territories keyed by position', () => {
    const [mine, theirs] = parseTerritoryRows([row({ is_mine: true, display_name: null }), row()]);
    expect(mine).toEqual({
      key: '0',
      isMine: true,
      ownerName: null,
      totalAreaM2: 12_500,
      coordinates: square,
    });
    expect(theirs?.ownerName).toBe('Ayesha');
    expect(theirs?.key).toBe('1');
  });

  it('drops malformed rows instead of drawing them', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const parsed = parseTerritoryRows([
      row({ geojson: { type: 'Polygon', coordinates: square[0] } }),
      row({ total_area_m2: -1 }),
      row({ geojson: { type: 'MultiPolygon', coordinates: [[[[74.3]]]] } }),
      row(),
    ]);
    expect(parsed).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith('Dropped malformed territory rows', 3);
    warn.mockRestore();
  });

  it('treats a missing payload as no territory', () => {
    expect(parseTerritoryRows(null)).toEqual([]);
  });
});
