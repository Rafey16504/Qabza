import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';
import { ur } from '@/i18n/strings/ur';

import { competitionTitle, formatMeasure, formatTimeLeft, seasonName } from './seasonFormat';
import {
  badgeFraction,
  badgeIds,
  badgeMeasure,
  parseBadges,
  parseCompetitions,
  parseSkins,
  type Competition,
} from './seasonsApi';
import { seasonMonth, timeLeft } from './timeLeft';

const now = new Date('2026-12-02T10:00:00Z');

describe('timeLeft', () => {
  it('uses days from two days out, then hours, then minutes', () => {
    expect(timeLeft(new Date('2026-12-05T11:00:00Z'), now)).toEqual({ unit: 'days', value: 3 });
    expect(timeLeft(new Date('2026-12-04T09:00:00Z'), now)).toEqual({ unit: 'hours', value: 47 });
    expect(timeLeft(new Date('2026-12-02T11:59:00Z'), now)).toEqual({
      unit: 'minutes',
      value: 119,
    });
    expect(timeLeft(new Date('2026-12-02T10:00:20Z'), now)).toEqual({ unit: 'minutes', value: 1 });
  });

  it('says ended once the time is up', () => {
    expect(timeLeft(now, now)).toEqual({ unit: 'ended', value: 0 });
    expect(timeLeft(new Date('2026-11-30T00:00:00Z'), now).unit).toBe('ended');
  });

  it('formats in both languages with Western digits', () => {
    const ends = new Date('2026-12-12T10:00:00Z');
    expect(formatTimeLeft(ends, now, en.seasons)).toBe('10 days left');
    expect(formatTimeLeft(ends, now, ur.seasons)).toBe('10 دن باقی');
  });
});

describe('seasonMonth', () => {
  it('reads the Pakistan month from a season start stored in UTC', () => {
    // 1 December 00:00 in Pakistan is 30 November 19:00 UTC.
    expect(seasonMonth(new Date('2026-11-30T19:00:00Z'))).toEqual({ month: 11, year: 2026 });
    expect(seasonName(new Date('2026-11-30T19:00:00Z'), en.seasons)).toBe('December 2026');
    expect(seasonName(new Date('2026-12-31T19:00:00Z'), ur.seasons)).toBe('جنوری 2027');
  });
});

const competitionRow = (extra: Record<string, unknown> = {}) => ({
  kind: 'city_week',
  region_id: 'lahore',
  name_en: 'Lahore',
  name_ur: 'لاہور',
  starts_at: '2026-11-29T19:00:00+00:00',
  ends_at: '2026-12-06T19:00:00+00:00',
  players: 12,
  leader_name: 'Ayesha',
  leader_area_m2: 25_000,
  my_rank: 3,
  my_area_m2: 4_000,
  ...extra,
});

describe('parseCompetitions', () => {
  it('maps the season and city rows', () => {
    const [season, city] = parseCompetitions([
      competitionRow({ kind: 'season', region_id: null, name_en: null, name_ur: null }),
      competitionRow({ my_rank: null, my_area_m2: null }),
    ]);
    expect(season?.kind).toBe('season');
    expect(season?.placeName).toBeNull();
    expect(city).toMatchObject({
      placeId: 'lahore',
      placeName: { en: 'Lahore', ur: 'لاہور' },
      myRank: null,
    });
    expect(city?.endsAt.toISOString()).toBe('2026-12-06T19:00:00.000Z');
  });

  it('drops malformed rows', () => {
    expect(
      parseCompetitions([
        competitionRow({ kind: 'club' }),
        competitionRow({ region_id: null }),
        competitionRow({ ends_at: 'soon' }),
        competitionRow({ players: -1 }),
      ]),
    ).toEqual([]);
    expect(parseCompetitions(null)).toEqual([]);
  });

  it('titles rows by season month or city', () => {
    const [season, city] = parseCompetitions([
      competitionRow({
        kind: 'season',
        region_id: null,
        name_en: null,
        name_ur: null,
        starts_at: '2026-11-30T19:00:00+00:00',
      }),
      competitionRow(),
    ]) as [Competition, Competition];
    expect(competitionTitle(season, en, 'en')).toBe('December 2026 season');
    expect(competitionTitle(city, en, 'en')).toBe('Lahore weekly');
    expect(competitionTitle(city, ur, 'ur')).toBe('لاہور ہفتہ وار');
  });
});

describe('badges', () => {
  it('parses known badges and leaves unknown ones out', () => {
    const badges = parseBadges([
      { badge_id: 'first_loop', earned: false, progress: 0, goal: 1, times: 0 },
      { badge_id: 'season_winner', earned: true, progress: 1, goal: 1, times: 2 },
      { badge_id: 'moon_walker', earned: true, progress: 1, goal: 1, times: 1 },
    ]);
    expect(badges.map((b) => b.id)).toEqual(['first_loop', 'season_winner']);
    expect(badges[1]?.times).toBe(2);
  });

  it('gives each badge a measure and a fraction done', () => {
    for (const id of badgeIds) expect(badgeMeasure[id]).toBeDefined();
    const badge = {
      id: 'distance_50km',
      earned: false,
      progress: 12_500,
      goal: 50_000,
      times: 0,
    } as const;
    expect(badgeFraction(badge)).toBe(0.25);
    expect(badgeFraction({ ...badge, earned: true, progress: 50_000 })).toBe(1);
  });

  it('formats progress in the badge unit', () => {
    expect(formatMeasure('distance', 12_345, en)).toBe('12.34 km');
    expect(formatMeasure('area', 10_000, en)).toBe('1.00 ha');
    expect(formatMeasure('level', 5, en)).toBe('5');
    expect(formatMeasure('count', 1_200, en)).toBe('1,200');
  });
});

describe('parseSkins', () => {
  it('keeps skins the app can draw', () => {
    const skins = parseSkins([
      { skin_id: 'plain', badge_id: null, unlocked: true, selected: false },
      { skin_id: 'jaali', badge_id: 'city_week_podium', unlocked: true, selected: true },
      { skin_id: 'neon', badge_id: 'level_10', unlocked: false, selected: false },
    ]);
    expect(skins.map((s) => s.id)).toEqual(['plain', 'jaali']);
    expect(skins[1]).toEqual({
      id: 'jaali',
      badgeId: 'city_week_podium',
      unlocked: true,
      selected: true,
    });
  });
});
