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
});
export type RecordOptions = z.infer<typeof recordOptionsSchema>;

const defaults: RecordOptions = { countdown: false, keepAwake: false, loopAlerts: true };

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

/** Whether the motion rationale was shown before (it appears once, ahead of the first Start). */
const motionAskedKey = 'qabza.motionAsked';

export function readMotionAsked(): Promise<boolean> {
  return readPreference(motionAskedKey, z.boolean(), false);
}

export function writeMotionAsked(): Promise<void> {
  return writePreference(motionAskedKey, true);
}

/** Whether the notification rationale was shown before (Android: once, ahead of the first Start that needs it). */
const notificationsAskedKey = 'qabza.notificationsAsked';

export function readNotificationsAsked(): Promise<boolean> {
  return readPreference(notificationsAskedKey, z.boolean(), false);
}

export function writeNotificationsAsked(): Promise<void> {
  return writePreference(notificationsAskedKey, true);
}
