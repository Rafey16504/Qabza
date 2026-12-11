import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { uploadTrail } from '@/features/activity/activityApi';
import { fetchCaptureResult } from '@/features/activity/captureApi';
import type { QabzaClient } from '@/lib/supabase';

import {
  fetchNotifications,
  fetchNotificationPreferences,
  fetchUnreadCount,
  markNotificationsRead,
  registerPushToken,
  saveNotificationSettings,
  saveQuietHours,
  unregisterPushToken,
} from './notificationsApi';

// Notifications end to end against the local stack (npm run test:integration): two uploads → capture worker →
// capture_ready + territory_taken rows → my_notifications. Synthetic coordinates near Turbat, away from other tests.

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const url = env('SUPABASE_URL');
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient<Database>(url, env('SUPABASE_SECRET_KEY'), options);
const password = `pw-${randomUUID()}`;
const userIds: string[] = [];

async function signedInPlayer(name: string): Promise<QabzaClient> {
  const email = `notify-${randomUUID()}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  userIds.push(data.user.id);
  const client = createClient<Database>(url, env('SUPABASE_PUBLISHABLE_KEY'), options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  const named = await client.from('profiles').update({ display_name: name }).eq('id', data.user.id);
  if (named.error) throw named.error;
  return client;
}

// `fixes` fixes heading east ~1.4 m apart, one a second, `hoursAgo` hours ago.
function walk(
  lat: number,
  lng: number,
  hoursAgo: number,
  fixes: number,
  name: string,
  mocked = false,
): TrailUpload {
  const startMs = Date.now() - hoursAgo * 3600_000;
  return {
    clientId: randomUUID(),
    type: 'walk',
    startedAtMs: startMs,
    endedAtMs: startMs + (fixes + 1) * 1000,
    name,
    points: Array.from({ length: fixes }, (_, i) => ({
      tsMs: startMs + 1000 * (i + 1),
      lat,
      lng: lng + 0.0000148 * i,
      accuracyM: 5,
      speedMps: 1.4,
      mocked,
      segment: 0,
    })),
  };
}

async function waitForCapture(client: QabzaClient, activityId: string): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await fetchCaptureResult(client, activityId)) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('capture result did not arrive within 60 s');
}

afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe('notifications (local stack)', () => {
  it('tells a player whose land was taken, and only them', async () => {
    const alice = await signedInPlayer('Alice');
    const bob = await signedInPlayer('Bob');
    const lat = 26.0 + Math.random() * 0.05;
    const lng = 63.02 + Math.random() * 0.05;
    const hers = await uploadTrail(alice, walk(lat, lng, 2, 120, 'Morning walk'));
    await waitForCapture(alice, hers.id);
    const his = await uploadTrail(bob, walk(lat, lng, 1, 60, 'Evening walk'));
    await waitForCapture(bob, his.id);

    const aliceList = await fetchNotifications(alice);
    const taken = aliceList.find((n) => n.kind === 'territory_taken');
    expect(taken).toMatchObject({ actorName: 'Bob', activityId: null, read: false });
    expect(taken?.areaM2).toBeGreaterThan(0);
    expect(aliceList.find((n) => n.kind === 'capture_ready')?.activityId).toBe(hers.id);
    expect((await fetchNotifications(bob)).map((n) => n.kind)).not.toContain('territory_taken');

    const unread = await fetchUnreadCount(alice);
    expect(unread).toBe(aliceList.filter((n) => !n.read).length);
    expect(
      await markNotificationsRead(
        bob,
        aliceList.map((n) => n.id),
      ),
    ).toBe(0);
    expect(await markNotificationsRead(alice, taken ? [taken.id] : [])).toBe(1);
    expect(await fetchUnreadCount(alice)).toBe(unread - 1);
  }, 150_000);

  it("saves push choices and this phone's token", async () => {
    const player = await signedInPlayer('Carol');
    expect(await fetchNotificationPreferences(player)).toEqual({
      types: { territoryTaken: false, captureReady: false, progress: false },
      quietHours: false,
    });
    await saveQuietHours(player, true);
    const choice = { territoryTaken: true, captureReady: false, progress: true };
    await saveNotificationSettings(player, choice);
    expect(await fetchNotificationPreferences(player)).toEqual({ types: choice, quietHours: true });

    const token = `ExponentPushToken[${randomUUID()}]`;
    await registerPushToken(player, token, 'android');
    await expect(registerPushToken(player, 'nonsense', 'android')).rejects.toMatchObject({
      code: '22023',
    });
    await unregisterPushToken(player, token);
  });
});
