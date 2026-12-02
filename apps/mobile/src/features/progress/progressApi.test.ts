import { describe, expect, it } from 'vitest';

import { levelFraction, parseProgress, parseRivals } from './progressApi';

const row = {
  xp: 250,
  level: 3,
  level_xp: 220,
  next_level_xp: 364,
  streak_days: 2,
  streak_bonus_pct: 10,
  area_held_m2: 12_300,
  best_area_held_m2: 20_000,
  best_claim_m2: 9_000,
  best_loop_m2: 4_500.5,
  first_loop_done: true,
  privacy_zone_done: false,
  profile_picture_done: false,
  planned_route_done: true,
};

describe('parseProgress', () => {
  it('maps the row', () => {
    expect(parseProgress([row])).toEqual({
      xp: 250,
      level: 3,
      levelXp: 220,
      nextLevelXp: 364,
      streakDays: 2,
      streakBonusPct: 10,
      areaHeldM2: 12_300,
      bestAreaHeldM2: 20_000,
      bestClaimM2: 9_000,
      bestLoopM2: 4_500.5,
      challenges: {
        firstLoop: true,
        privacyZone: false,
        profilePicture: false,
        plannedRoute: true,
      },
    });
  });

  it('throws on a missing or malformed row', () => {
    expect(() => parseProgress([])).toThrow();
    expect(() => parseProgress([{ ...row, level: 0 }])).toThrow();
  });
});

describe('parseRivals', () => {
  it('maps directions and drops malformed rows', () => {
    expect(
      parseRivals([
        { direction: 'took_from', display_name: 'Ayesha', area_m2: 1200 },
        { direction: 'took_from', display_name: 'Ayesha', area_m2: 800 },
        { direction: 'took_yours', display_name: 'Bilal', area_m2: 300 },
        { direction: 'sideways', display_name: 'Ghost', area_m2: 1 },
        { direction: 'took_from', display_name: '', area_m2: 1 },
      ]),
    ).toEqual([
      { direction: 'tookFrom', rank: 1, displayName: 'Ayesha', areaM2: 1200 },
      { direction: 'tookFrom', rank: 2, displayName: 'Ayesha', areaM2: 800 },
      { direction: 'tookYours', rank: 1, displayName: 'Bilal', areaM2: 300 },
    ]);
    expect(parseRivals(null)).toEqual([]);
  });
});

describe('levelFraction', () => {
  it('is the share of the current level done', () => {
    expect(levelFraction({ xp: 292, levelXp: 220, nextLevelXp: 364 })).toBeCloseTo(0.5);
    expect(levelFraction({ xp: 0, levelXp: 0, nextLevelXp: 100 })).toBe(0);
  });

  it('stays within 0–1 and survives a degenerate span', () => {
    expect(levelFraction({ xp: 500, levelXp: 220, nextLevelXp: 364 })).toBe(1);
    expect(levelFraction({ xp: 10, levelXp: 20, nextLevelXp: 20 })).toBe(0);
  });
});
