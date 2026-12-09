import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import { anyOn, allOff, parseNotificationRows, type NotificationItem } from './notificationsApi';
import { notificationText } from './notificationText';
import { parsePushData, pushTarget } from './pushData';

const activityId = '6f1c2a54-3b1e-4c9a-9f43-2d1e0b6a7c11';

describe('parsePushData', () => {
  it("reads capture ready with the player's activity", () => {
    expect(parsePushData({ kind: 'capture_ready', activityId })).toEqual({
      kind: 'capture_ready',
      activityId,
    });
  });

  it.each(['territory_taken', 'badge_earned', 'level_up'] as const)('reads %s', (kind) => {
    expect(parsePushData({ kind })).toEqual({ kind });
  });

  it('treats unknown, malformed or incomplete data as other', () => {
    expect(parsePushData({ kind: 'season_party' })).toEqual({ kind: 'other' });
    expect(parsePushData({ kind: 'capture_ready' })).toEqual({ kind: 'other' });
    expect(parsePushData({ kind: 'capture_ready', activityId: 'not-a-uuid' })).toEqual({
      kind: 'other',
    });
    expect(parsePushData(null)).toEqual({ kind: 'other' });
  });
});

describe('pushTarget', () => {
  it('opens the activity, badges, progress or the list', () => {
    expect(pushTarget({ kind: 'capture_ready', activityId })).toEqual({
      pathname: '/profile/activity/[id]',
      params: { id: activityId },
    });
    expect(pushTarget({ kind: 'badge_earned' })).toEqual({ pathname: '/profile/badges' });
    expect(pushTarget({ kind: 'level_up' })).toEqual({ pathname: '/profile' });
    expect(pushTarget({ kind: 'territory_taken' })).toEqual({ pathname: '/notifications' });
    expect(pushTarget({ kind: 'other' })).toEqual({ pathname: '/notifications' });
    expect(pushTarget(parsePushData({ kind: 'loop_closed' }))).toEqual({ pathname: '/record' });
  });
});

describe('parseNotificationRows', () => {
  it('maps rows and drops malformed or unknown kinds', () => {
    const rows = [
      {
        id: 7,
        kind: 'territory_taken',
        created_at: '2026-12-02T10:00:00Z',
        read: false,
        area_m2: 1200,
        actor_name: 'Bob',
        activity_id: null,
        badge_id: null,
        level: null,
      },
      { id: 6, kind: 'new_kind', created_at: '2026-12-02T09:00:00Z', read: true },
      { id: 'x', kind: 'level_up' },
    ];
    expect(parseNotificationRows(rows)).toEqual([
      {
        id: 7,
        kind: 'territory_taken',
        createdAtMs: Date.parse('2026-12-02T10:00:00Z'),
        read: false,
        areaM2: 1200,
        actorName: 'Bob',
        activityId: null,
        badgeId: null,
        level: null,
      },
    ]);
    expect(parseNotificationRows(null)).toEqual([]);
  });
});

describe('settings', () => {
  it('is off until one type is on', () => {
    expect(anyOn(allOff)).toBe(false);
    expect(anyOn({ ...allOff, progress: true })).toBe(true);
  });
});

describe('notificationText', () => {
  const base: NotificationItem = {
    id: 1,
    kind: 'territory_taken',
    createdAtMs: 0,
    read: false,
    areaM2: 1200,
    actorName: 'Bob',
    activityId: null,
    badgeId: null,
    level: null,
  };

  it('names who took the land and how much', () => {
    expect(notificationText(base, en)).toEqual({
      title: en.notifications.territoryTakenTitle,
      body: en.notifications.territoryTaken('Bob', '1,200 m²'),
    });
    expect(notificationText({ ...base, actorName: null }, en).body).toBe(
      en.notifications.territoryTaken(en.notifications.someone, '1,200 m²'),
    );
  });

  it('says when a capture earned nothing', () => {
    const ready = { ...base, kind: 'capture_ready' as const, activityId, actorName: null };
    expect(notificationText(ready, en).body).toBe(en.notifications.captureReady('1,200 m²'));
    expect(notificationText({ ...ready, areaM2: 0 }, en).body).toBe(
      en.notifications.captureReadyNothing,
    );
  });

  it('names the badge and the level', () => {
    expect(
      notificationText({ ...base, kind: 'badge_earned', badgeId: 'first_loop' }, en).body,
    ).toBe(en.notifications.badge(en.seasons.badgeNames.first_loop));
    expect(notificationText({ ...base, kind: 'level_up', level: 6 }, en)).toEqual({
      title: en.notifications.levelTitle('6'),
      body: en.notifications.level('6'),
    });
  });
});
