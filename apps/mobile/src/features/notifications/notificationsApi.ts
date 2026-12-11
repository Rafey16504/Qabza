import { z } from 'zod';

import type { QabzaClient } from '@/lib/supabase';

import { isNotificationKind, type NotificationKind } from './pushData';

// Notifications on the server (migration 19): the in-app list, unread count, read marks, push settings and this
// device's push token. Plain functions that take the client.

export const notificationsPageSize = 30;

export interface NotificationItem {
  id: number;
  kind: NotificationKind;
  createdAtMs: number;
  read: boolean;
  areaM2: number | null;
  /** territory_taken: who took it (null if they have no name). */
  actorName: string | null;
  /** capture_ready: the player's own activity. */
  activityId: string | null;
  badgeId: string | null;
  level: number | null;
}

const notificationRow = z.object({
  id: z.number().int(),
  kind: z.string(),
  created_at: z.string(),
  read: z.boolean(),
  area_m2: z.number().nullish(),
  actor_name: z.string().nullish(),
  activity_id: z.string().nullish(),
  badge_id: z.string().nullish(),
  level: z.number().int().nullish(),
});

/** Parses a page; malformed rows and kinds this app doesn't know yet (a newer server) are dropped. */
export function parseNotificationRows(rows: unknown): NotificationItem[] {
  if (!Array.isArray(rows)) return [];
  const items: NotificationItem[] = [];
  let dropped = 0;
  for (const row of rows) {
    const parsed = notificationRow.safeParse(row);
    const kind = parsed.success ? parsed.data.kind : '';
    if (!parsed.success || !isNotificationKind(kind)) {
      dropped += 1;
      continue;
    }
    const r = parsed.data;
    items.push({
      id: r.id,
      kind,
      createdAtMs: Date.parse(r.created_at),
      read: r.read,
      areaM2: r.area_m2 ?? null,
      actorName: r.actor_name ?? null,
      activityId: r.activity_id ?? null,
      badgeId: r.badge_id ?? null,
      level: r.level ?? null,
    });
  }
  if (dropped > 0) console.warn('Dropped notification rows', dropped);
  return items;
}

/** A page of the player's notifications, newest first; pass the last id shown to get the next page. */
export async function fetchNotifications(
  client: QabzaClient,
  beforeId: number | null = null,
): Promise<NotificationItem[]> {
  const { data, error } = await client.rpc('my_notifications', {
    ...(beforeId === null ? {} : { before_id: beforeId }),
    max_rows: notificationsPageSize,
  });
  if (error) throw error;
  return parseNotificationRows(data);
}

export async function fetchUnreadCount(client: QabzaClient): Promise<number> {
  const { data, error } = await client.rpc('unread_notifications');
  if (error) throw error;
  return z.number().int().nonnegative().parse(data);
}

/** Marks the given notifications read (the ones on screen, at most 100); returns how many changed. */
export async function markNotificationsRead(client: QabzaClient, ids: number[]): Promise<number> {
  if (ids.length === 0) return 0;
  const { data, error } = await client.rpc('mark_notifications_read', { ids: ids.slice(0, 100) });
  if (error) throw error;
  return z.number().int().nonnegative().parse(data);
}

/** The push types, each on or off. */
export interface NotificationSettings {
  territoryTaken: boolean;
  captureReady: boolean;
  progress: boolean;
}

export const allOff: NotificationSettings = {
  territoryTaken: false,
  captureReady: false,
  progress: false,
};

/** Quiet hours are kept apart from the types: they only hold pushes, so they never prompt or register the phone. */
export interface NotificationPreferences {
  types: NotificationSettings;
  quietHours: boolean;
}

export const anyOn = (settings: NotificationSettings): boolean =>
  settings.territoryTaken || settings.captureReady || settings.progress;

/** The change turns at least one type on (`previous` null = nothing chosen before). Only then is the system asked. */
export const turnedOn = (
  previous: NotificationSettings | null,
  next: NotificationSettings,
): boolean =>
  (Object.keys(next) as (keyof NotificationSettings)[]).some(
    (key) => next[key] && !(previous?.[key] ?? false),
  );

/** What the player chose; everything off when they never did. */
export async function fetchNotificationPreferences(
  client: QabzaClient,
): Promise<NotificationPreferences> {
  const { data, error } = await client
    .from('notification_settings')
    .select('territory_taken, capture_ready, progress, quiet_hours')
    .maybeSingle();
  if (error) throw error;
  if (!data) return { types: allOff, quietHours: false };
  return {
    types: {
      territoryTaken: data.territory_taken,
      captureReady: data.capture_ready,
      progress: data.progress,
    },
    quietHours: data.quiet_hours,
  };
}

export async function saveNotificationSettings(
  client: QabzaClient,
  settings: NotificationSettings,
): Promise<void> {
  const { error } = await client.rpc('set_notification_settings', {
    territory_taken: settings.territoryTaken,
    capture_ready: settings.captureReady,
    progress: settings.progress,
  });
  if (error) throw error;
}

export async function saveQuietHours(client: QabzaClient, enabled: boolean): Promise<void> {
  const { error } = await client.rpc('set_quiet_hours', { enabled });
  if (error) throw error;
}

export async function registerPushToken(
  client: QabzaClient,
  token: string,
  platform: 'android' | 'ios',
): Promise<void> {
  const { error } = await client.rpc('register_push_token', { token, platform });
  if (error) throw error;
}

export async function unregisterPushToken(client: QabzaClient, token: string): Promise<void> {
  const { error } = await client.rpc('unregister_push_token', { token });
  if (error) throw error;
}
