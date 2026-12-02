import { badgeIds, type BadgeId } from '@/features/seasons/seasonsApi';
import type { Strings } from '@/i18n/strings/en';
import { formatArea } from '@/lib/formatArea';

import type { NotificationItem } from './notificationsApi';

const isBadgeId = (value: string): value is BadgeId =>
  (badgeIds as readonly string[]).includes(value);

/** A row's title and sentence in the app's language (pushes are worded by the server). */
export function notificationText(
  item: NotificationItem,
  t: Strings,
): { title: string; body: string } {
  const n = t.notifications;
  const area = formatArea(item.areaM2 ?? 0, t.units);
  switch (item.kind) {
    case 'territory_taken':
      return {
        title: n.territoryTakenTitle,
        body: n.territoryTaken(item.actorName ?? n.someone, area),
      };
    case 'capture_ready':
      return {
        title: n.captureReadyTitle,
        body: (item.areaM2 ?? 0) > 0 ? n.captureReady(area) : n.captureReadyNothing,
      };
    case 'badge_earned': {
      const name =
        item.badgeId !== null && isBadgeId(item.badgeId)
          ? t.seasons.badgeNames[item.badgeId]
          : t.seasons.badges;
      return { title: n.badgeTitle, body: n.badge(name) };
    }
    case 'level_up': {
      const level = String(item.level ?? 1);
      return { title: n.levelTitle(level), body: n.level(level) };
    }
  }
}
