import { flagReason } from '@/features/activity/activityFlags';
import type { Strings } from '@/i18n/strings/en';

import type { InboxItem } from './inboxApi';

/** Why an activity earned nothing, as sentences: one per anti-cheat flag, else one for the reason. */
export function inboxReasonText(item: Pick<InboxItem, 'reason' | 'flags'>, t: Strings): string[] {
  if (item.reason === 'flagged' && item.flags.length > 0) {
    return item.flags.map((flag) => flagReason(flag, t));
  }
  return [t.inbox.reasons[item.reason]];
}
