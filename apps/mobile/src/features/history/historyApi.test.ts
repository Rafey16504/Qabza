import { describe, expect, it } from 'vitest';

import { filterArgs, noActivityFilter, parseActivityDetail, parseActivityRows } from './historyApi';

const row = {
  id: 'a1',
  type: 'run',
  status: 'done',
  started_at: '2026-11-03T08:00:00+00:00',
  ended_at: '2026-11-03T08:30:00+00:00',
  distance_m: 5012.4,
  moving_s: 1700,
  new_m2: 500,
  taken_m2: 200,
  flags: [],
};

describe('parseActivityRows', () => {
  it('maps rows and keeps the last one as the cursor', () => {
    const page = parseActivityRows([
      row,
      { ...row, id: 'a2', started_at: '2026-11-02T08:00:00+00:00' },
    ]);
    expect(page.activities).toHaveLength(2);
    expect(page.activities[0]).toMatchObject({ id: 'a1', claimedM2: 700, movingS: 1700 });
    expect(page.cursor).toEqual({ id: 'a2', startedAt: '2026-11-02T08:00:00+00:00' });
  });

  it('has no claimed area before capture', () => {
    const page = parseActivityRows([{ ...row, status: 'pending', new_m2: null, taken_m2: null }]);
    expect(page.activities[0]?.claimedM2).toBeNull();
  });

  it('drops malformed rows and handles a non-array', () => {
    expect(parseActivityRows([{ ...row, type: 'drive' }, row]).activities).toHaveLength(1);
    expect(parseActivityRows(null)).toEqual({ activities: [], cursor: null });
  });

  it('carries the name (null when missing, as from an older server)', () => {
    const page = parseActivityRows([
      { ...row, name: 'Evening run' },
      { ...row, id: 'a2' },
    ]);
    expect(page.activities.map((a) => a.name)).toEqual(['Evening run', null]);
  });

  it('carries the anti-cheat flags', () => {
    const page = parseActivityRows([{ ...row, flags: ['mock_location'] }]);
    expect(page.activities[0]?.flags).toEqual(['mock_location']);
  });
});

describe('parseActivityDetail', () => {
  const detail = {
    ...row,
    covered_m2: 900,
    too_late_m2: 100,
    loop_area_m2: 0,
    trail: {
      type: 'MultiLineString',
      coordinates: [
        [
          [74.3, 31.5],
          [74.31, 31.51],
        ],
        [
          [74.32, 31.52],
          [74.33, 31.53],
        ],
      ],
    },
  };

  it('carries name and note', () => {
    const parsed = parseActivityDetail({ ...detail, name: 'Night ride', note: 'Windy' });
    expect(parsed).toMatchObject({ name: 'Night ride', note: 'Windy' });
    expect(parseActivityDetail(detail)?.note).toBeNull();
    expect(parseActivityDetail(detail)?.steps).toBeNull();
    expect(parseActivityDetail({ ...detail, steps: 5120 })?.steps).toBe(5120);
  });

  it('keeps segments apart and swaps lng/lat into LatLng', () => {
    const parsed = parseActivityDetail(detail);
    expect(parsed?.segments).toHaveLength(2);
    expect(parsed?.segments[0]?.[0]).toEqual({ latitude: 31.5, longitude: 74.3 });
    expect(parsed?.capture).toEqual({
      coveredM2: 900,
      newM2: 500,
      takenM2: 200,
      tooLateM2: 100,
      loopAreaM2: 0,
    });
  });

  it('has no capture breakdown before capture', () => {
    const parsed = parseActivityDetail({
      ...detail,
      covered_m2: null,
      new_m2: null,
      taken_m2: null,
      too_late_m2: null,
      loop_area_m2: null,
    });
    expect(parsed?.capture).toBeNull();
  });

  it('reads a missing route (all inside privacy zones) as no segments', () => {
    expect(parseActivityDetail({ ...detail, trail: null })?.segments).toEqual([]);
  });

  it('rejects a trail that is not a MultiLineString', () => {
    expect(
      parseActivityDetail({ ...detail, trail: { type: 'Point', coordinates: [1, 2] } }),
    ).toBeNull();
  });
});

describe('filterArgs', () => {
  it('sends nothing for no filter or a blank search', () => {
    expect(filterArgs(noActivityFilter)).toEqual({});
    expect(filterArgs({ ...noActivityFilter, search: '   ' })).toEqual({});
  });

  it('trims the search and sends type and times as ISO strings', () => {
    expect(
      filterArgs({
        search: ' canal ',
        type: 'run',
        startedFromMs: Date.UTC(2026, 10, 26),
        startedBeforeMs: Date.UTC(2026, 11, 1),
      }),
    ).toEqual({
      search: 'canal',
      activity_type: 'run',
      started_from: '2026-11-26T00:00:00.000Z',
      started_before: '2026-12-01T00:00:00.000Z',
    });
  });
});
