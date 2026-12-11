import { z } from 'zod';

import type { Strings } from '@/i18n/strings/en';
import { formatArea } from '@/lib/formatArea';

import type { NotificationItem, NotificationSettings } from './notificationsApi';
import { notificationText } from './notificationText';
import type { NotificationKind } from './pushData';

// iPhone builds without APNs (free Apple ID, step 53): the phone itself turns new rows of the bell into local
// notifications whenever Qabza runs (open, recording, or a background refresh). Mirrors the server's rules in
// `private.due_pushes` / `notification_config` (quiet hours only if the player turned them on), except quiet hours
// follow the phone's own clock. Plain module.

export const localPushConfig = {
  quietStartMinute: 22 * 60,
  quietEndMinute: 8 * 60,
  /** Older rows are never shown (the server's push_max_age). */
  maxAgeMs: 24 * 60 * 60 * 1000,
  takenMinGapMs: 60 * 60 * 1000,
  takenMaxPerDay: 5,
  /** How often an open (or recording) app checks. */
  pollMs: 3 * 60 * 1000,
} as const;

export const localPushStateSchema = z.object({
  /** Every row up to this id is handled; null = never checked on this phone (the first check shows nothing). */
  seenId: z.number().int().nullable(),
  /** Rows above seenId already shown (seenId stays below a row held for quiet hours). */
  shownIds: z.array(z.number().int()),
  /** When a "taken" notice was shown, for the gap and the daily cap. */
  takenAtMs: z.array(z.number()),
});
export type LocalPushState = z.infer<typeof localPushStateSchema>;

export const emptyLocalPushState: LocalPushState = { seenId: null, shownIds: [], takenAtMs: [] };

export interface LocalNotice {
  title: string;
  body: string;
  data: { kind: NotificationKind; activityId?: string };
}

const settingFor: Record<NotificationKind, keyof NotificationSettings> = {
  territory_taken: 'territoryTaken',
  capture_ready: 'captureReady',
  badge_earned: 'progress',
  level_up: 'progress',
};

/** Minutes since local midnight → inside 22:00–08:00. */
export function isQuietMinute(minute: number): boolean {
  const { quietStartMinute: start, quietEndMinute: end } = localPushConfig;
  return start <= end ? minute >= start && minute < end : minute >= start || minute < end;
}

/** One notice for every "taken" row since the last: the player who took the most, how many others, the total. */
function takenNotice(rows: NotificationItem[], t: Strings): LocalNotice {
  const n = t.notifications;
  const byName = new Map<string, number>();
  for (const row of rows) {
    const name = row.actorName ?? n.someone;
    byName.set(name, (byName.get(name) ?? 0) + (row.areaM2 ?? 0));
  }
  const [top] = [...byName.entries()].sort((a, b) => b[1] - a[1]);
  const name = top?.[0] ?? n.someone;
  const area = formatArea(
    rows.reduce((sum, row) => sum + (row.areaM2 ?? 0), 0),
    t.units,
  );
  const others = byName.size - 1;
  const body =
    others === 0
      ? n.territoryTaken(name, area)
      : others === 1
        ? n.territoryTakenOneOther(name, area)
        : n.territoryTakenOthers(name, String(others), area);
  return { title: n.territoryTakenTitle, body, data: { kind: 'territory_taken' } };
}

function rowNotice(row: NotificationItem, t: Strings): LocalNotice {
  const { title, body } = notificationText(row, t);
  return {
    title,
    body,
    data:
      row.kind === 'capture_ready' && row.activityId !== null
        ? { kind: row.kind, activityId: row.activityId }
        : { kind: row.kind },
  };
}

export interface PickInput {
  items: NotificationItem[];
  settings: NotificationSettings;
  quietHours: boolean;
  state: LocalPushState;
  nowMs: number;
  localMinute: number;
  t: Strings;
}

/** What to show now and the state to save. Re-running with the saved state shows nothing twice. */
export function pickLocalNotices(input: PickInput): {
  notices: LocalNotice[];
  state: LocalPushState;
} {
  const { items, settings, quietHours, state, nowMs, localMinute, t } = input;
  const maxId = items.reduce((max, item) => Math.max(max, item.id), 0);
  if (state.seenId === null) {
    return { notices: [], state: { seenId: maxId, shownIds: [], takenAtMs: [] } };
  }
  const seenId = state.seenId;
  const fresh = items
    .filter((item) => item.id > seenId && !state.shownIds.includes(item.id))
    .sort((a, b) => a.id - b.id);
  const quiet = quietHours && isQuietMinute(localMinute);
  const takenAtMs = state.takenAtMs.filter((at) => at > nowMs - 24 * 60 * 60 * 1000);
  const takenAllowed =
    !quiet &&
    takenAtMs.length < localPushConfig.takenMaxPerDay &&
    takenAtMs.every((at) => at <= nowMs - localPushConfig.takenMinGapMs);

  const notices: LocalNotice[] = [];
  const held: number[] = [];
  const done: number[] = [];
  const taken: NotificationItem[] = [];
  for (const item of fresh) {
    const dropped =
      item.read ||
      item.createdAtMs <= nowMs - localPushConfig.maxAgeMs ||
      !settings[settingFor[item.kind]];
    if (dropped) done.push(item.id);
    else if (item.kind === 'territory_taken') {
      if (takenAllowed) taken.push(item);
      else held.push(item.id);
    } else if (quiet && item.kind !== 'capture_ready') held.push(item.id);
    else {
      notices.push(rowNotice(item, t));
      done.push(item.id);
    }
  }
  if (taken.length > 0) {
    notices.push(takenNotice(taken, t));
    done.push(...taken.map((item) => item.id));
    takenAtMs.push(nowMs);
  }

  const nextSeen = held.length > 0 ? Math.min(...held) - 1 : Math.max(seenId, maxId);
  const shownIds = [...state.shownIds, ...done].filter((id) => id > nextSeen);
  return { notices, state: { seenId: nextSeen, shownIds, takenAtMs } };
}
