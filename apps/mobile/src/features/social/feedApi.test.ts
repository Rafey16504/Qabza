import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import {
  appendFeedPage,
  feedMaxOffset,
  feedPageSize,
  formatFeedDay,
  nextFeedOffset,
  parseFeed,
  type FeedEntry,
} from './feedApi';

const row = {
  entry_key: 'k1',
  display_name: 'Ayesha',
  avatar_path: null,
  is_me: false,
  is_friend: true,
  activity_type: 'run',
  activity_name: 'Morning run',
  ended_on: '2026-11-30',
  distance_m: 5230.4,
  moving_s: 1712,
  claimed_m2: 4200,
};

describe('parseFeed', () => {
  it('maps rows and drops malformed ones', () => {
    const parsed = parseFeed([
      row,
      { ...row, entry_key: '' },
      { ...row, activity_type: 'drive' },
      'x',
    ]);
    expect(parsed).toEqual([
      {
        key: 'k1',
        displayName: 'Ayesha',
        avatarPath: null,
        isMe: false,
        isFriend: true,
        type: 'run',
        activityName: 'Morning run',
        endedOn: '2026-11-30',
        distanceM: 5230.4,
        movingS: 1712,
        claimedM2: 4200,
      },
    ]);
  });

  it('returns nothing for a non-array', () => {
    expect(parseFeed(null)).toEqual([]);
  });

  it('refuses a day with a time in it', () => {
    expect(parseFeed([{ ...row, ended_on: '2026-11-30T08:05:00Z' }])).toEqual([]);
  });
});

describe('paging', () => {
  const entry = (key: string) => ({ ...parseFeed([row])[0], key }) as FeedEntry;

  it('keeps the first copy of a row that comes twice', () => {
    const merged = appendFeedPage([entry('a'), entry('b')], [entry('b'), entry('c')]);
    expect(merged.map((e) => e.key)).toEqual(['a', 'b', 'c']);
  });

  it('stops after a short page or at the server depth', () => {
    expect(nextFeedOffset(0, feedPageSize)).toBe(feedPageSize);
    expect(nextFeedOffset(0, feedPageSize - 1)).toBeNull();
    expect(nextFeedOffset(feedMaxOffset, feedPageSize)).toBeNull();
  });
});

describe('formatFeedDay', () => {
  const now = new Date(2026, 11, 3, 9, 0).getTime();

  it('names today and yesterday', () => {
    expect(formatFeedDay('2026-12-03', now, en.dates)).toBe('Today');
    expect(formatFeedDay('2026-12-02', now, en.dates)).toBe('Yesterday');
  });

  it('gives weekday, date and month this year, the year otherwise', () => {
    expect(formatFeedDay('2026-11-30', now, en.dates)).toBe('Mon 30 Nov');
    expect(formatFeedDay('2025-11-30', now, en.dates)).toBe('30 Nov 2025');
  });
});
