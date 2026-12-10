import { requireOptionalNativeModule } from 'expo';

import { logCode } from '@/lib/logCode';

// The only binding to modules/qabza-recording-notice (Android): restyles the location service's notification so it
// shows in the shade and on the lock screen without sound, and opens the recorder when tapped; while recording its
// text follows the stats (step 49). Best effort: without the module (iOS, an older dev build) the service's own
// notification stays, and recording is unaffected.

export interface RecordingNotice {
  taskName: string;
  title: string;
  body: string;
  channelName: string;
  color: string;
  deepLink: string;
  /** Epoch ms the moving clock would have started; the notification counts up from it by itself. */
  chronometerStartMs?: string;
}

/** The live part of the notice, from the recorder's stats. */
export interface RecordingNoticeStats {
  title: string;
  body: string;
  chronometerStartMs: number | null;
}

interface QabzaRecordingNoticeNative {
  show: (notice: RecordingNotice) => void;
  /** Only re-words a notice already showing (or about to): never brings one back after hide. */
  update?: (notice: RecordingNotice) => void;
  hide: () => void;
}

const native =
  process.env.EXPO_OS === 'android'
    ? requireOptionalNativeModule<QabzaRecordingNoticeNative>('QabzaRecordingNotice')
    : null;

// The engine shows the notice when the service starts (or recovery finds it running); stats arrive separately and
// win over the fixed text, so a late show never puts "Qabza is recording" back over them.
let base: RecordingNotice | null = null;
let stats: RecordingNoticeStats | null = null;

function merged(notice: RecordingNotice): RecordingNotice {
  if (stats === null) return notice;
  const { chronometerStartMs, ...text } = stats;
  return {
    ...notice,
    ...text,
    ...(chronometerStartMs === null ? {} : { chronometerStartMs: String(chronometerStartMs) }),
  };
}

export function showRecordingNotice(notice: RecordingNotice): void {
  base = notice;
  try {
    native?.show(merged(notice));
  } catch (error) {
    logCode('Recording notice failed', error);
  }
}

export function updateRecordingNotice(next: RecordingNoticeStats): void {
  stats = next;
  // Builds from step 52 have no update: they keep the fixed text.
  if (base === null || !native?.update) return;
  try {
    native.update(merged(base));
  } catch (error) {
    logCode('Recording notice update failed', error);
  }
}

export function hideRecordingNotice(): void {
  base = null;
  stats = null;
  try {
    native?.hide();
  } catch (error) {
    logCode('Recording notice hide failed', error);
  }
}
