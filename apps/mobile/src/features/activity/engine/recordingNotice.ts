import { requireOptionalNativeModule } from 'expo';

import { logCode } from '@/lib/logCode';

// The only binding to modules/qabza-recording-notice (Android): restyles the location service's notification so it
// shows in the shade and on the lock screen without sound, and opens the recorder when tapped. Best effort: without
// the module (iOS, an older dev build) the service's own notification stays, and recording is unaffected.

export interface RecordingNotice {
  taskName: string;
  title: string;
  body: string;
  channelName: string;
  color: string;
  deepLink: string;
}

interface QabzaRecordingNoticeNative {
  show: (notice: RecordingNotice) => void;
  hide: () => void;
}

const native =
  process.env.EXPO_OS === 'android'
    ? requireOptionalNativeModule<QabzaRecordingNoticeNative>('QabzaRecordingNotice')
    : null;

export function showRecordingNotice(notice: RecordingNotice): void {
  try {
    native?.show(notice);
  } catch (error) {
    logCode('Recording notice failed', error);
  }
}

export function hideRecordingNotice(): void {
  try {
    native?.hide();
  } catch (error) {
    logCode('Recording notice hide failed', error);
  }
}
