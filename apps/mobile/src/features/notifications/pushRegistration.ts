import { z } from 'zod';

import type { Strings } from '@/i18n/strings/en';
import { logCode } from '@/lib/logCode';
import { readPreference, writePreference } from '@/lib/preferences';
import type { QabzaClient } from '@/lib/supabase';

import {
  anyOn,
  fetchNotificationPreferences,
  registerPushToken,
  saveNotificationSettings,
  turnedOn,
  unregisterPushToken,
  type NotificationSettings,
} from './notificationsApi';
import { startLocalPushChecks, stopLocalPushChecks } from './localPushRunner';
import {
  createPushChannels,
  pushDelivery,
  readPushPermission,
  readPushToken,
  requestPushPermission,
} from './pushClient';

// Turning pushes on and off. The player's choice is saved on the server first (it decides what is sent); the system
// prompt only follows a type the player turned on, and this phone's token is registered once allowed.

/** The token this phone registered, so sign out can remove it from the server. */
const pushTokenKey = 'qabza.pushToken';
const pushTokenSchema = z.string().nullable();

/** 'kept': nothing was turned on, so permission and registration were left as they were (no prompt, no error). */
export type ApplyResult = 'on' | 'off' | 'kept' | 'blocked' | 'unavailable';

const platform = (): 'android' | 'ios' => (process.env.EXPO_OS === 'ios' ? 'ios' : 'android');

// Set when this build couldn't get a token (no FCM config, a dev client): later switches report it again without
// retrying, until the app restarts.
let registrationFailed = false;

async function registerThisPhone(
  client: QabzaClient,
  channels: Strings['notifications']['channels'],
): Promise<void> {
  if (pushDelivery === 'local') {
    await startLocalPushChecks();
    return;
  }
  await createPushChannels(channels);
  let token: string;
  try {
    token = await readPushToken();
  } catch (caught) {
    registrationFailed = true;
    throw caught;
  }
  await registerPushToken(client, token, platform());
  await writePreference(pushTokenKey, token);
}

/**
 * Saves the choice (throws if that fails). Only when it turns a type on: asks the system for permission and
 * registers this phone. 'blocked' = the player said no to the system prompt (or earlier); 'unavailable' = this
 * build can't get a push token (no FCM config, a dev client) or the server refused it. `previous` is null when
 * nothing was chosen before (onboarding).
 */
export async function applyNotificationSettings(
  client: QabzaClient,
  settings: NotificationSettings,
  previous: NotificationSettings | null,
  channels: Strings['notifications']['channels'],
): Promise<ApplyResult> {
  await saveNotificationSettings(client, settings);
  if (!anyOn(settings)) {
    await stopLocalPushChecks().catch((caught: unknown) => {
      logCode('Stopping local notification checks failed', caught);
    });
    return 'off';
  }
  if (!turnedOn(previous, settings)) return 'kept';
  let permission = await readPushPermission();
  if (permission === 'undetermined') permission = await requestPushPermission();
  if (permission !== 'granted') return 'blocked';
  if (registrationFailed) return 'unavailable';
  try {
    await registerThisPhone(client, channels);
    return 'on';
  } catch (caught) {
    logCode('Push registration failed', caught);
    return 'unavailable';
  }
}

/** On launch: tokens can change, and another account may have used this phone. Never prompts. */
export async function refreshPushToken(
  client: QabzaClient,
  channels: Strings['notifications']['channels'],
): Promise<void> {
  try {
    if ((await readPushPermission()) !== 'granted') return;
    if (!anyOn((await fetchNotificationPreferences(client)).types)) return;
    await registerThisPhone(client, channels);
  } catch (caught) {
    logCode('Push token refresh failed', caught);
  }
}

/** Before sign out: stop pushes to this phone for the account leaving it. Never blocks signing out. */
export async function forgetPushToken(client: QabzaClient): Promise<void> {
  await stopLocalPushChecks().catch((caught: unknown) => {
    logCode('Stopping local notification checks failed', caught);
  });
  const token = await readPreference(pushTokenKey, pushTokenSchema, null);
  if (token === null) return;
  try {
    await unregisterPushToken(client, token);
  } catch (caught) {
    logCode('Push token removal failed', caught);
  }
  await writePreference(pushTokenKey, null);
}
