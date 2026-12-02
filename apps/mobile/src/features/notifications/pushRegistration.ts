import { z } from 'zod';

import type { Strings } from '@/i18n/strings/en';
import { logCode } from '@/lib/logCode';
import { readPreference, writePreference } from '@/lib/preferences';
import type { QabzaClient } from '@/lib/supabase';

import {
  anyOn,
  fetchNotificationSettings,
  registerPushToken,
  saveNotificationSettings,
  unregisterPushToken,
  type NotificationSettings,
} from './notificationsApi';
import {
  createPushChannels,
  readPushPermission,
  readPushToken,
  requestPushPermission,
} from './pushClient';

// Turning pushes on and off. The player's choice is saved on the server first (it decides what is sent); the system
// prompt only follows a type the player turned on, and this phone's token is registered once allowed.

/** The token this phone registered, so sign out can remove it from the server. */
const pushTokenKey = 'qabza.pushToken';
const pushTokenSchema = z.string().nullable();

export type ApplyResult = 'on' | 'off' | 'blocked' | 'unavailable';

const platform = (): 'android' | 'ios' => (process.env.EXPO_OS === 'ios' ? 'ios' : 'android');

async function registerThisPhone(
  client: QabzaClient,
  channels: Strings['notifications']['channels'],
): Promise<void> {
  await createPushChannels(channels);
  const token = await readPushToken();
  await registerPushToken(client, token, platform());
  await writePreference(pushTokenKey, token);
}

/**
 * Saves the choice (throws if that fails), then asks the system for permission when a type is on and registers
 * this phone. 'blocked' = the player said no to the system prompt (or earlier); 'unavailable' = this build can't
 * get a push token (no FCM config, a dev client) or the server refused it.
 */
export async function applyNotificationSettings(
  client: QabzaClient,
  settings: NotificationSettings,
  channels: Strings['notifications']['channels'],
): Promise<ApplyResult> {
  await saveNotificationSettings(client, settings);
  if (!anyOn(settings)) return 'off';
  let permission = await readPushPermission();
  if (permission === 'undetermined') permission = await requestPushPermission();
  if (permission !== 'granted') return 'blocked';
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
    if (!anyOn(await fetchNotificationSettings(client))) return;
    await registerThisPhone(client, channels);
  } catch (caught) {
    logCode('Push token refresh failed', caught);
  }
}

/** Before sign out: stop pushes to this phone for the account leaving it. Never blocks signing out. */
export async function forgetPushToken(client: QabzaClient): Promise<void> {
  const token = await readPreference(pushTokenKey, pushTokenSchema, null);
  if (token === null) return;
  try {
    await unregisterPushToken(client, token);
  } catch (caught) {
    logCode('Push token removal failed', caught);
  }
  await writePreference(pushTokenKey, null);
}
