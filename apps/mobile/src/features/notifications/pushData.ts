import { z } from 'zod';

// What a push carries (`data` built by private.due_pushes): the kind and, for capture_ready, the player's own
// activity id. Never a location. Plain module so it can be unit-tested.

export const notificationKinds = [
  'territory_taken',
  'capture_ready',
  'badge_earned',
  'level_up',
] as const;
export type NotificationKind = (typeof notificationKinds)[number];

export type PushData =
  | { kind: 'capture_ready'; activityId: string }
  | { kind: Exclude<NotificationKind, 'capture_ready'> | 'other' }
  /** Not a push: the phone's own "loop closed" notice while recording (step 42). */
  | { kind: 'loop_closed' };

const pushDataSchema = z.object({
  kind: z.string(),
  activityId: z.uuid().optional(),
});

export function isNotificationKind(value: string): value is NotificationKind {
  return (notificationKinds as readonly string[]).includes(value);
}

const isPlainKind = (value: string): value is Exclude<NotificationKind, 'capture_ready'> =>
  value !== 'capture_ready' && isNotificationKind(value);

export function parsePushData(data: unknown): PushData {
  const parsed = pushDataSchema.safeParse(data);
  if (!parsed.success) return { kind: 'other' };
  const { kind, activityId } = parsed.data;
  if (kind === 'capture_ready') return activityId ? { kind, activityId } : { kind: 'other' };
  if (kind === 'loop_closed') return { kind };
  return isPlainKind(kind) ? { kind } : { kind: 'other' };
}

export type PushTarget =
  | { pathname: '/profile/activity/[id]'; params: { id: string } }
  | { pathname: '/profile/badges' }
  | { pathname: '/profile' }
  | { pathname: '/notifications' }
  | { pathname: '/record' };

/** Android and iPhone builds with APNs get server pushes; other iPhone builds show the bell's rows themselves. */
export function pushDeliveryFor(
  os: string | undefined,
  iosPush: 'apns' | undefined,
): 'remote' | 'local' {
  return os === 'ios' && iosPush !== 'apns' ? 'local' : 'remote';
}

/** Where tapping a push (or a row in the list) opens. */
export function pushTarget(data: PushData): PushTarget {
  switch (data.kind) {
    case 'capture_ready':
      return { pathname: '/profile/activity/[id]', params: { id: data.activityId } };
    case 'badge_earned':
      return { pathname: '/profile/badges' };
    case 'level_up':
      return { pathname: '/profile' };
    case 'loop_closed':
      return { pathname: '/record' };
    default:
      return { pathname: '/notifications' };
  }
}
