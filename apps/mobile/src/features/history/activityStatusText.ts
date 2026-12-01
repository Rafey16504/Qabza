import type { Strings } from '@/i18n/strings/en';
import { formatArea } from '@/lib/formatArea';

import type { ActivitySummaryRow } from './historyApi';

/**
 * What capture made of an activity, in a few words: the claimed area once done, otherwise where it stands. A flagged
 * activity (anti-cheat) says part of it didn't count, or that none did when no fix was kept (distance 0); the detail
 * screen says why.
 */
export function activityStatusText(
  {
    status,
    claimedM2,
    flags = [],
    distanceM,
  }: Pick<ActivitySummaryRow, 'status' | 'claimedM2'> &
    Partial<Pick<ActivitySummaryRow, 'flags' | 'distanceM'>>,
  t: Strings,
): string {
  const text = statusText(status, claimedM2, t);
  if (flags.length === 0 || status !== 'done') return text;
  return distanceM === 0 ? t.status.notCounted : t.status.partlyNotCounted(text);
}

function statusText(
  status: ActivitySummaryRow['status'],
  claimedM2: ActivitySummaryRow['claimedM2'],
  t: Strings,
): string {
  switch (status) {
    case 'pending':
    case 'processing':
      return t.status.capturing;
    case 'failed':
      return t.status.failed;
    case 'rejected':
      return t.status.rejected;
    case 'done':
      return claimedM2 === null || claimedM2 === 0
        ? t.status.nothingNew
        : t.status.claimed(formatArea(claimedM2, t.units));
  }
}
