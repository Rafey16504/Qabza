import { formatArea } from '@/lib/formatArea';

import type { ActivitySummaryRow } from './historyApi';

const partlyNotCounted = "part didn't count";
const notCounted = "Didn't count";

/**
 * What capture made of an activity, in a few words: the claimed area once done, otherwise where it stands. A flagged
 * activity (anti-cheat) says part of it didn't count, or that none did when no fix was kept (distance 0); the detail
 * screen says why.
 */
export function activityStatusText({
  status,
  claimedM2,
  flags = [],
  distanceM,
}: Pick<ActivitySummaryRow, 'status' | 'claimedM2'> &
  Partial<Pick<ActivitySummaryRow, 'flags' | 'distanceM'>>): string {
  const text = statusText(status, claimedM2);
  if (flags.length === 0 || status !== 'done') return text;
  return distanceM === 0 ? notCounted : `${text} · ${partlyNotCounted}`;
}

function statusText(
  status: ActivitySummaryRow['status'],
  claimedM2: ActivitySummaryRow['claimedM2'],
): string {
  switch (status) {
    case 'pending':
    case 'processing':
      return 'Capturing…';
    case 'failed':
      return "Capture didn't finish";
    case 'rejected':
      return 'Not counted';
    case 'done':
      return claimedM2 === null || claimedM2 === 0
        ? 'Nothing new claimed'
        : `+${formatArea(claimedM2)} claimed`;
  }
}
