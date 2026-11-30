import { useSyncExternalStore } from 'react';

import { getUploadStatus, subscribeUploads, type UploadStatus } from './uploadQueue';

/** Live upload state of one local activity ('queued' until the queue reaches it). */
export function useUploadStatus(activityId: string | null): UploadStatus {
  return useSyncExternalStore(subscribeUploads, () =>
    activityId === null ? 'queued' : (getUploadStatus(activityId) ?? 'queued'),
  );
}
