import { formatArea } from '@/lib/formatArea';

import type { ActivitySummaryRow } from './historyApi';

/** What capture made of an activity, in a few words: the claimed area once done, otherwise where it stands. */
export function activityStatusText({
  status,
  claimedM2,
}: Pick<ActivitySummaryRow, 'status' | 'claimedM2'>): string {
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
