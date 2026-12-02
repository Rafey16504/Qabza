import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { uploadTrail } from '@/features/activity/activityApi';
import { fetchCaptureResult } from '@/features/activity/captureApi';
import type { QabzaClient } from '@/lib/supabase';

import { fetchFeed, fetchFeedPublic, setFeedPublic, type FeedRequest } from './feedApi';
import { acceptFriend, fetchFriendCode, requestFriend } from './friendsApi';

// The feed end to end against the local stack (npm run test:integration): friends see a finished activity, strangers
// only once its owner shows it publicly. Periods, flags and escaping are covered in supabase/tests/database/feed.test.sql.
// Synthetic coordinates in Multan, away from any locally seeded city and other tests.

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

async function signedInPlayer(name: string): Promise<{ client: QabzaClient; id: string }> {
  const email = `feed-${randomUUID()}@example.test`;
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
  return { client, id: data.user.id };
}

// 90 fixes heading east at walking pace, ending a minute ago.
function walk(name: string): TrailUpload {
  const lat = 30.15 + Math.random() * 0.05;
  const lng = 71.42 + Math.random() * 0.05;
  const startMs = Date.now() - 150_000;
  return {
    clientId: randomUUID(),
    type: 'walk',
    name,
    startedAtMs: startMs,
    endedAtMs: startMs + 91_000,
    points: Array.from({ length: 90 }, (_, i) => ({
      tsMs: startMs + 1000 * (i + 1),
      lat,
      lng: lng + 0.0000148 * i,
      accuracyM: 5,
      speedMps: 1.4,
      mocked: false,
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

const friendsToday: FeedRequest = { scope: 'friends', period: 'today', query: '', offset: 0 };
const everyoneToday: FeedRequest = { ...friendsToday, scope: 'everyone' };

afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe('feed (local stack)', () => {
  it('shows a finished activity to friends, and to everyone once its owner shares', async () => {
    const owner = await signedInPlayer(`Feed owner ${randomUUID().slice(0, 6)}`);
    const friend = await signedInPlayer('Feed friend');
    const stranger = await signedInPlayer('Feed stranger');
    const activityName = `Canal loop ${randomUUID().slice(0, 6)}`;
    const uploaded = await uploadTrail(owner.client, walk(activityName));
    await waitForCapture(owner.client, uploaded.id);

    expect(await requestFriend(friend.client, await fetchFriendCode(owner.client))).toBe('sent');
    expect(await acceptFriend(owner.client, friend.id)).toBe(true);

    const own = await fetchFeed(owner.client, friendsToday);
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ isMe: true, activityName, type: 'walk' });
    expect(own[0]?.claimedM2).toBeGreaterThan(0);
    // Nothing that points to the activity or where it happened.
    expect(Object.keys(own[0] ?? {})).not.toContain('id');
    expect(own[0]?.key).not.toBe(uploaded.id);

    const seenByFriend = await fetchFeed(friend.client, friendsToday);
    expect(seenByFriend).toMatchObject([{ isMe: false, isFriend: true, activityName }]);

    const search = { ...everyoneToday, query: activityName.slice(-6) };
    expect(await fetchFeed(stranger.client, search)).toEqual([]);
    expect(await fetchFeedPublic(owner.client)).toBe(false);
    await setFeedPublic(owner.client, true);
    expect(await fetchFeedPublic(owner.client)).toBe(true);
    expect(await fetchFeed(stranger.client, search)).toMatchObject([
      { isMe: false, isFriend: false, activityName },
    ]);
    expect(await fetchFeed(stranger.client, friendsToday)).toEqual([]);

    await setFeedPublic(owner.client, false);
    expect(await fetchFeed(stranger.client, search)).toEqual([]);
  }, 120_000);

  it('refuses an offset past the paging depth and signed-out callers', async () => {
    const player = await signedInPlayer('Feed checker');
    await expect(
      fetchFeed(player.client, { ...friendsToday, offset: 100_000 }),
    ).rejects.toMatchObject({ code: '22023' });
    const signedOut = createClient<Database>(url, env('SUPABASE_PUBLISHABLE_KEY'), options);
    await expect(fetchFeed(signedOut, friendsToday)).rejects.toMatchObject({ code: '42501' });
  });
});
