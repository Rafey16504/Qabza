import { requireOptionalNativeModule } from 'expo';

import { logCode } from '@/lib/logCode';

import type { LiveActivityContent, LiveActivityLabels } from './liveActivityContent';

// The recording's iOS Live Activity (modules/qabza-live-activity + the targets/live-activity widget). Best effort:
// no module (Android, an older build) or Live Activities turned off means nothing shows, never a failed recording.

interface QabzaLiveActivityNative {
  isEnabled: () => boolean;
  isRunning: () => boolean;
  startAsync: (labels: LiveActivityLabels, content: LiveActivityContent) => Promise<void>;
  updateAsync: (content: LiveActivityContent) => Promise<void>;
  endAsync: () => Promise<void>;
}

const native = requireOptionalNativeModule<QabzaLiveActivityNative>('QabzaLiveActivity');

export const liveActivity = native
  ? {
      isRunning: () => native.isRunning(),
      start: (labels: LiveActivityLabels, content: LiveActivityContent) =>
        native.isEnabled()
          ? native.startAsync(labels, content).catch((error: unknown) => {
              logCode('Live Activity start failed', error);
            })
          : Promise.resolve(),
      update: (content: LiveActivityContent) =>
        native.updateAsync(content).catch((error: unknown) => {
          logCode('Live Activity update failed', error);
        }),
      end: () =>
        native.endAsync().catch((error: unknown) => {
          logCode('Live Activity end failed', error);
        }),
    }
  : null;
