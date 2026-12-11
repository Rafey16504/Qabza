import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { currentStrings } from '@/i18n/language';
import type { Strings } from '@/i18n/strings/en';
import { logCode } from '@/lib/logCode';
import { readPreference, writePreference } from '@/lib/preferences';
import { supabase, type QabzaClient } from '@/lib/supabase';

import {
  emptyLocalPushState,
  localPushStateSchema,
  pickLocalNotices,
  type LocalPushState,
} from './localPushes';
import { fetchNotificationPreferences, fetchNotifications } from './notificationsApi';
import { pushDelivery, readPushPermission, showLocalNotice } from './pushClient';

// iPhone builds without APNs (step 53): checks the bell for new rows and shows them as local notifications. Runs while
// the app is open or recording (usePushSetup polls) and in iOS background refresh (the task below, which iOS runs when
// it chooses, often hours apart). index.ts imports this module before the router so the task exists at launch.

const stateKey = 'qabza.localPushes';
const taskName = 'qabza-local-pushes';
/** Minutes; iOS treats it as a floor and decides the real timing. */
const backgroundIntervalMin = 15;

let running: Promise<void> | null = null;

async function check(client: QabzaClient, t: Strings): Promise<void> {
  const { data } = await client.auth.getSession();
  if (!data.session) return;
  const [{ types, quietHours }, items, state] = await Promise.all([
    fetchNotificationPreferences(client),
    fetchNotifications(client),
    readPreference<LocalPushState>(stateKey, localPushStateSchema, emptyLocalPushState),
  ]);
  const now = new Date();
  const picked = pickLocalNotices({
    items,
    settings: types,
    quietHours,
    state,
    nowMs: now.getTime(),
    localMinute: now.getHours() * 60 + now.getMinutes(),
    t,
  });
  // Saved first: a notice is never shown twice, even if showing one fails.
  await writePreference(stateKey, picked.state);
  // Without permission the rows still count as handled, so allowing later doesn't bring back a pile of old ones.
  if ((await readPushPermission()) !== 'granted') return;
  for (const notice of picked.notices) await showLocalNotice(notice);
}

/** One check at a time; a call while one runs waits for it. Never throws. */
export function checkLocalPushes(client: QabzaClient, t: Strings): Promise<void> {
  running ??= check(client, t)
    .catch((caught: unknown) => {
      logCode('Local notification check failed', caught);
    })
    .finally(() => {
      running = null;
    });
  return running;
}

/** A type is on and allowed: ask iOS for background refreshes too. */
export async function startLocalPushChecks(): Promise<void> {
  if (pushDelivery !== 'local' || (await TaskManager.isTaskRegisteredAsync(taskName))) return;
  await BackgroundTask.registerTaskAsync(taskName, { minimumInterval: backgroundIntervalMin });
}

/** Everything off, or signing out: no more background checks, and the next account starts fresh. */
export async function stopLocalPushChecks(): Promise<void> {
  if (pushDelivery !== 'local') return;
  if (await TaskManager.isTaskRegisteredAsync(taskName)) {
    await BackgroundTask.unregisterTaskAsync(taskName);
  }
  // A check still running would save the leaving account's place after the reset.
  await running;
  await writePreference(stateKey, emptyLocalPushState);
}

if (pushDelivery === 'local') {
  TaskManager.defineTask(taskName, async () => {
    await checkLocalPushes(supabase, currentStrings());
    return BackgroundTask.BackgroundTaskResult.Success;
  });
}
