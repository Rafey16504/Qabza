import { describe, expect, it } from 'vitest';

import { isDetachedRow, parseLeaderboard, parsePlaces, toBoard } from './leaderboardApi';

const row = (place: number, extra: Record<string, unknown> = {}) => ({
  place,
  rank: place,
  display_name: `Player ${String(place)}`,
  avatar_path: null,
  area_m2: 1000 / place,
  is_me: false,
  ...extra,
});

describe('parseLeaderboard', () => {
  it('maps rows and keeps the server order', () => {
    const entries = parseLeaderboard([
      row(1, { avatar_path: 'a/avatar.jpg' }),
      row(2, { is_me: true }),
    ]);
    expect(entries).toEqual([
      {
        place: 1,
        rank: 1,
        displayName: 'Player 1',
        avatarPath: 'a/avatar.jpg',
        areaM2: 1000,
        isMe: false,
      },
      { place: 2, rank: 2, displayName: 'Player 2', avatarPath: null, areaM2: 500, isMe: true },
    ]);
  });

  it('drops malformed rows and non-arrays', () => {
    expect(parseLeaderboard([row(1), { place: 2 }, row(3, { area_m2: -1 })])).toHaveLength(1);
    expect(parseLeaderboard(null)).toEqual([]);
  });
});

describe('isDetachedRow', () => {
  it('marks the own row sent after the top rows', () => {
    const entries = parseLeaderboard([row(1), row(2), row(57, { is_me: true })]);
    expect(entries.map((_, i) => isDetachedRow(entries, i))).toEqual([false, false, true]);
  });
});

describe('parsePlaces', () => {
  it('keeps both names and drops unknown kinds', () => {
    const places = parsePlaces([
      {
        region_id: 'lahore',
        kind: 'city',
        parent_id: 'pakistan',
        name_en: 'Lahore',
        name_ur: 'لاہور',
        rank: 1,
        area_m2: 5000,
        players: 3,
      },
      {
        region_id: 'x',
        kind: 'planet',
        name_en: 'X',
        name_ur: 'X',
        rank: 1,
        area_m2: 0,
        players: 0,
      },
    ]);
    expect(places).toEqual([
      {
        id: 'lahore',
        kind: 'city',
        name: { en: 'Lahore', ur: 'لاہور' },
        rank: 1,
        areaM2: 5000,
        players: 3,
      },
    ]);
  });
});

describe('toBoard', () => {
  it('reads a board from a route param, falling back to the week', () => {
    expect(toBoard('season')).toBe('season');
    expect(toBoard('held')).toBe('held');
    expect(toBoard('month')).toBe('week');
    expect(toBoard(undefined)).toBe('week');
  });
});
