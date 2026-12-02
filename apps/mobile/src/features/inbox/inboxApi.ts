import { activityTypeSchema, type ActivityType } from '@qabza/shared';
import { z } from 'zod';

import { activityFlagsSchema, type ActivityFlag } from '@/features/activity/activityFlags';
import type { QabzaClient } from '@/lib/supabase';

// The "needs attention" inbox on the server: the player's activities that earned nothing, with why
// (public.my_inbox), and dismissing them (public.dismiss_inbox). Plain functions that take the client.

export const inboxReasons = [
  'capture_failed',
  'flagged',
  'privacy_zones',
  'too_short',
  'too_late',
] as const;
/** `other` = a reason this app doesn't know yet (a newer server); shown with a general sentence. */
export type InboxReason = (typeof inboxReasons)[number] | 'other';

export interface InboxItem {
  id: string;
  type: ActivityType;
  startedAtMs: number;
  name: string | null;
  reason: InboxReason;
  flags: ActivityFlag[];
  distanceM: number;
  /** Moving time; null for activities stored before it was measured. */
  movingS: number | null;
}

const isKnownReason = (value: string): value is (typeof inboxReasons)[number] =>
  (inboxReasons as readonly string[]).includes(value);

const inboxRow = z.object({
  id: z.string(),
  type: activityTypeSchema,
  started_at: z.string(),
  name: z.string().nullish(),
  reason: z.string().transform((value): InboxReason => (isKnownReason(value) ? value : 'other')),
  flags: activityFlagsSchema,
  // Optional so an older server's rows still parse.
  distance_m: z.number().nonnegative().optional(),
  moving_s: z.number().nonnegative().nullish(),
});

/** Parses the inbox; malformed rows are dropped (and counted in the log). */
export function parseInboxRows(rows: unknown): InboxItem[] {
  if (!Array.isArray(rows)) return [];
  const items: InboxItem[] = [];
  let dropped = 0;
  for (const row of rows) {
    const parsed = inboxRow.safeParse(row);
    if (!parsed.success) {
      dropped += 1;
      continue;
    }
    const r = parsed.data;
    items.push({
      id: r.id,
      type: r.type,
      startedAtMs: Date.parse(r.started_at),
      name: r.name ?? null,
      reason: r.reason,
      flags: r.flags,
      distanceM: r.distance_m ?? 0,
      movingS: r.moving_s ?? null,
    });
  }
  if (dropped > 0) console.warn('Dropped malformed inbox rows', dropped);
  return items;
}

/** The player's activities that earned nothing and aren't dismissed, newest first (up to 100). */
export async function fetchInbox(client: QabzaClient): Promise<InboxItem[]> {
  const { data, error } = await client.rpc('my_inbox');
  if (error) throw error;
  return parseInboxRows(data);
}

/** Dismisses the given activities, or everything in the inbox when `ids` is null; returns how many. */
export async function dismissInbox(client: QabzaClient, ids: string[] | null): Promise<number> {
  const { data, error } = await client.rpc(
    'dismiss_inbox',
    ids === null ? {} : { activity_ids: ids },
  );
  if (error) throw error;
  return z.number().int().nonnegative().parse(data);
}
