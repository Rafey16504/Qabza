import { useEffect, useSyncExternalStore } from 'react';
import { z } from 'zod';

import { readPreference, writePreference } from '@/lib/preferences';

// The Record tab's options (sheet: app/record-options.tsx), kept on this phone under `qabza.recordOptions`. A tiny
// shared store so the sheet and the Record screen see a change at once.

const key = 'qabza.recordOptions';

const recordOptionsSchema = z.object({
  countdown: z.boolean().catch(false),
  keepAwake: z.boolean().catch(false),
  /** Step 42: a buzz + message when a loop closes, a notification with the screen off. */
  loopAlerts: z.boolean().catch(true),
  /** Step 50: spoken directions while following a route (owner: on by default; the recorder's mute button too). */
  voiceDirections: z.boolean().catch(true),
});
export type RecordOptions = z.infer<typeof recordOptionsSchema>;

const defaults: RecordOptions = {
  countdown: false,
  keepAwake: false,
  loopAlerts: true,
  voiceDirections: true,
};

let current = defaults;
let loading: Promise<void> | null = null;
// A change made before the stored value loads wins over it.
let changed = false;
const listeners = new Set<() => void>();

function emit(next: RecordOptions) {
  current = next;
  for (const listener of listeners) listener();
}

function load() {
  loading ??= readPreference(key, recordOptionsSchema, defaults).then((stored) => {
    if (!changed) emit(stored);
  });
  return loading;
}

/** The options outside React (the background task's loop alerts). */
export async function readRecordOptions(): Promise<RecordOptions> {
  await load();
  return current;
}

export function setRecordOption<K extends keyof RecordOptions>(
  option: K,
  value: RecordOptions[K],
): void {
  const next = { ...current, [option]: value };
  changed = true;
  emit(next);
  void writePreference(key, next);
}

export function useRecordOptions(): RecordOptions {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => current,
  );
}

// Each one-time question is remembered once answered (or skipped), so it is never asked again (step 46). Its current
// state lives in Recording options and Account.
const askedFlag = (key: string) => ({
  read: () => readPreference(key, z.boolean(), false),
  write: () => writePreference(key, true),
});

/** The motion rationale (once, ahead of the first Start). */
const motionAsked = askedFlag('qabza.motionAsked');
export const readMotionAsked = motionAsked.read;
export const writeMotionAsked = motionAsked.write;

/** The notification rationale (Android: once, ahead of the first Start that needs it). */
const notificationsAsked = askedFlag('qabza.notificationsAsked');
export const readNotificationsAsked = notificationsAsked.read;
export const writeNotificationsAsked = notificationsAsked.write;

/** The screen-off (background location) rationale. */
const backgroundAsked = askedFlag('qabza.backgroundAsked');
export const readBackgroundAsked = backgroundAsked.read;
export const writeBackgroundAsked = backgroundAsked.write;

/** The recorder's location rationale (Allow or Not now). */
const locationAsked = askedFlag('qabza.locationAsked');
export const readLocationAsked = locationAsked.read;
export const writeLocationAsked = locationAsked.write;
