import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { z } from 'zod';

import type { Strings } from '@/i18n/strings/en';
import { env } from '@/lib/env';

import type { LocalNotice } from './localPushes';
import { pushDeliveryFor, parsePushData, type PushData } from './pushData';

// The only expo-notifications import (ESLint). Permission, Android channels, this build's Expo push token and the
// tap / arrival listeners. Pushes are sent by the server (migration 19); local notifications are the recorder's
// "loop closed" notice (step 42) and, on iPhone builds without APNs, the bell's rows (step 53).

/** 'remote': the server pushes through Expo. 'local': this iPhone build can't get pushes and shows them itself. */
export const pushDelivery = pushDeliveryFor(process.env.EXPO_OS, env.EXPO_PUBLIC_IOS_PUSH);

// app.config.ts puts the EAS project id here; the token is tied to it.
const projectIdSchema = z.object({ eas: z.object({ projectId: z.string() }) });

export type PushPermission = 'granted' | 'undetermined' | 'blocked';

function permissionOf(status: Notifications.NotificationPermissionsStatus): PushPermission {
  if (status.granted) return 'granted';
  return status.canAskAgain ? 'undetermined' : 'blocked';
}

export async function readPushPermission(): Promise<PushPermission> {
  return permissionOf(await Notifications.getPermissionsAsync());
}

/** Shows the system prompt (only after the player chose a type in our own screen) and returns the answer. */
export async function requestPushPermission(): Promise<PushPermission> {
  return permissionOf(await Notifications.requestPermissionsAsync());
}

/** One Android channel per kind the server sends (`private.push_channel`), so each can be muted in system settings. */
export async function createPushChannels(
  names: Strings['notifications']['channels'],
): Promise<void> {
  if (process.env.EXPO_OS !== 'android') return;
  await Promise.all(
    (['territory', 'activity', 'progress'] as const).map((id) =>
      Notifications.setNotificationChannelAsync(id, {
        name: names[id],
        importance: Notifications.AndroidImportance.DEFAULT,
      }),
    ),
  );
}

/** This build's Expo push token. Throws without a push-capable build (no FCM config on Android, Expo Go). */
export async function readPushToken(): Promise<string> {
  const parsed = projectIdSchema.safeParse(Constants.expoConfig?.extra);
  if (!parsed.success) throw new Error('No EAS project id');
  const { projectId } = parsed.data.eas;
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return token.data;
}

/** In the foreground a push still shows as a banner (no sound): the bell updates too. */
export function showPushesInForeground(): void {
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
  });
}

/** The player tapped a push (also the one that launched the app). Returns the unsubscribe. */
export function onPushOpened(listener: (data: PushData) => void): () => void {
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    listener(parsePushData(last.notification.request.content.data));
    Notifications.clearLastNotificationResponse();
  }
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    listener(parsePushData(response.notification.request.content.data));
    Notifications.clearLastNotificationResponse();
  });
  return () => {
    subscription.remove();
  };
}

/** A push arrived while the app is open. Returns the unsubscribe. */
export function onPushReceived(listener: () => void): () => void {
  const subscription = Notifications.addNotificationReceivedListener(() => {
    listener();
  });
  return () => {
    subscription.remove();
  };
}

/** A row of the bell shown by the phone itself (iPhone without APNs); its data opens the same screen as a push. */
export async function showLocalNotice(notice: LocalNotice): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { title: notice.title, body: notice.body, data: notice.data, sound: 'default' },
    trigger: null,
  });
}

/** Android channel of the loop notice: it buzzes (the recording notice on `qabza-recording` stays silent). */
const loopChannelId = 'qabza-loops';
/** One notice at a time: a newer loop replaces it, and the next recording can take it away. */
const loopNoticeId = 'qabza-loop-closed';

/**
 * The recorder's "loop closed" notice, shown at once with a vibration. Words and an area only, never a place (it can
 * show on the lock screen). Skipped without the notification permission (asked in the start flow on Android).
 */
export async function showLoopNotice(text: {
  title: string;
  body: string;
  channelName: string;
}): Promise<void> {
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  if (process.env.EXPO_OS === 'android') {
    await Notifications.setNotificationChannelAsync(loopChannelId, {
      name: text.channelName,
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: true,
      vibrationPattern: [0, 250, 150, 250],
      sound: null,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
  await Notifications.scheduleNotificationAsync({
    identifier: loopNoticeId,
    content: { title: text.title, body: text.body, data: { kind: 'loop_closed' } },
    trigger: process.env.EXPO_OS === 'android' ? { channelId: loopChannelId } : null,
  });
}

/** Takes the last "loop closed" notice out of the shade (a new recording starts). */
export async function dismissLoopNotice(): Promise<void> {
  await Notifications.dismissNotificationAsync(loopNoticeId);
}
