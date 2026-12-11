import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import {
  emptyLocalPushState,
  isQuietMinute,
  localPushConfig,
  pickLocalNotices,
  type LocalPushState,
} from './localPushes';
import { allOff, turnedOn, type NotificationItem } from './notificationsApi';
import { pushDeliveryFor } from './pushData';

const activityId = '6f1c2a54-3b1e-4c9a-9f43-2d1e0b6a7c11';
const nowMs = Date.parse('2026-12-10T12:00:00Z');
const noon = 12 * 60;
const allOn = { territoryTaken: true, captureReady: true, progress: true };
const hour = 60 * 60 * 1000;

function item(id: number, overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id,
    kind: 'level_up',
    createdAtMs: nowMs - 60_000,
    read: false,
    areaM2: null,
    actorName: null,
    activityId: null,
    badgeId: null,
    level: 3,
    ...overrides,
  };
}

const taken = (id: number, actorName: string | null, areaM2: number) =>
  item(id, { kind: 'territory_taken', actorName, areaM2, level: null });

const seen = (seenId: number, more: Partial<LocalPushState> = {}): LocalPushState => ({
  seenId,
  shownIds: [],
  takenAtMs: [],
  ...more,
});

const pick = (
  items: NotificationItem[],
  state: LocalPushState,
  more: { localMinute?: number; settings?: typeof allOn; quietHours?: boolean } = {},
) =>
  pickLocalNotices({
    items,
    settings: more.settings ?? allOn,
    quietHours: more.quietHours ?? false,
    state,
    nowMs,
    localMinute: more.localMinute ?? noon,
    t: en,
  });

describe('pickLocalNotices', () => {
  it('shows nothing on the first check and remembers where it is', () => {
    const result = pick([item(7), item(5)], emptyLocalPushState);
    expect(result.notices).toEqual([]);
    expect(result.state.seenId).toBe(7);
    expect(pick([], emptyLocalPushState).state.seenId).toBe(0);
  });

  it('shows each new row once, with the data a tap needs', () => {
    const ready = item(11, { kind: 'capture_ready', areaM2: 1200, activityId, level: null });
    const first = pick([ready, item(10), item(9)], seen(9));
    expect(first.notices.map((notice) => notice.data)).toEqual([
      { kind: 'level_up' },
      { kind: 'capture_ready', activityId },
    ]);
    expect(first.notices[0]?.title).toBe(en.notifications.levelTitle('3'));
    expect(first.state).toEqual(seen(11));
    expect(pick([ready, item(10)], first.state).notices).toEqual([]);
  });

  it('skips read, old and turned-off rows', () => {
    const rows = [
      item(4, { read: true }),
      item(3, { createdAtMs: nowMs - localPushConfig.maxAgeMs - 1 }),
      taken(2, 'Ali', 50),
    ];
    const result = pick(rows, seen(1), { settings: { ...allOn, territoryTaken: false } });
    expect(result.notices).toEqual([]);
    expect(result.state.seenId).toBe(4);
  });

  it('batches "taken" rows into one notice naming the biggest taker', () => {
    const one = pick([taken(3, 'Ali', 400), taken(2, 'Ali', 100)], seen(1));
    expect(one.notices).toHaveLength(1);
    expect(one.notices[0]?.body).toBe(en.notifications.territoryTaken('Ali', '500 m²'));
    expect(one.state.takenAtMs).toEqual([nowMs]);

    const two = pick([taken(3, 'Sara', 900), taken(2, 'Ali', 100)], seen(1));
    expect(two.notices[0]?.body).toBe(en.notifications.territoryTakenOneOther('Sara', '1,000 m²'));

    const many = pick([taken(4, null, 50), taken(3, 'Sara', 900), taken(2, 'Ali', 100)], seen(1));
    expect(many.notices[0]?.body).toBe(
      en.notifications.territoryTakenOthers('Sara', '2', '1,050 m²'),
    );
  });

  it('holds "taken" within an hour of the last one and past 5 a day', () => {
    const soon = pick([taken(2, 'Ali', 50)], seen(1, { takenAtMs: [nowMs - hour / 2] }));
    expect(soon.notices).toEqual([]);
    expect(soon.state.seenId).toBe(1);

    const capped = Array.from({ length: 5 }, (_, i) => nowMs - (i + 2) * hour);
    expect(pick([taken(2, 'Ali', 50)], seen(1, { takenAtMs: capped })).notices).toEqual([]);

    const later = pick([taken(2, 'Ali', 50)], seen(1, { takenAtMs: [nowMs - 2 * hour] }));
    expect(later.notices).toHaveLength(1);
  });

  it('shows everything at night while quiet hours are off', () => {
    const night = pick([taken(3, 'Ali', 50), item(2)], seen(1), { localMinute: 23 * 60 });
    expect(night.notices.map((notice) => notice.data.kind)).toEqual([
      'level_up',
      'territory_taken',
    ]);
    expect(night.state.seenId).toBe(3);
  });

  it('holds all but capture ready in quiet hours, then shows them once without repeats', () => {
    const ready = item(3, { kind: 'capture_ready', areaM2: 0, activityId, level: null });
    const night = pick([ready, item(2)], seen(1), { localMinute: 23 * 60, quietHours: true });
    expect(night.notices.map((notice) => notice.data.kind)).toEqual(['capture_ready']);
    expect(night.state).toEqual(seen(1, { shownIds: [3] }));

    const morning = pick([ready, item(2)], night.state, { localMinute: 9 * 60, quietHours: true });
    expect(morning.notices.map((notice) => notice.data.kind)).toEqual(['level_up']);
    expect(morning.state).toEqual(seen(3));
  });
});

describe('isQuietMinute', () => {
  it('spans midnight from 22:00 to 08:00', () => {
    expect(isQuietMinute(22 * 60)).toBe(true);
    expect(isQuietMinute(3 * 60)).toBe(true);
    expect(isQuietMinute(8 * 60)).toBe(false);
    expect(isQuietMinute(21 * 60 + 59)).toBe(false);
  });
});

describe('turnedOn', () => {
  it('is true only when a type goes from off to on', () => {
    const territory = { ...allOff, territoryTaken: true };
    expect(turnedOn(null, territory)).toBe(true);
    expect(turnedOn(allOff, territory)).toBe(true);
    expect(turnedOn(allOn, territory)).toBe(false);
    expect(turnedOn(territory, territory)).toBe(false);
    expect(turnedOn(null, allOff)).toBe(false);
  });
});

describe('pushDeliveryFor', () => {
  it('uses server pushes on Android and on iPhone builds with APNs', () => {
    expect(pushDeliveryFor('android', undefined)).toBe('remote');
    expect(pushDeliveryFor('ios', 'apns')).toBe('remote');
    expect(pushDeliveryFor('ios', undefined)).toBe('local');
  });
});
