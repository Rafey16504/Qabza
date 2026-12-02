import { randomUUID } from 'node:crypto';

import type { Database } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { avatarBucket, avatarPath, avatarUrls, uploadAvatar } from '@/features/progress/avatarApi';
import type { QabzaClient } from '@/lib/supabase';

import {
  acceptFriend,
  fetchFriendCode,
  fetchFriends,
  removeFriendship,
  requestFriend,
} from './friendsApi';
import { fetchLeaderboard, fetchPlaces } from './leaderboardApi';

// Friends and leaderboards end to end against the local stack (npm run test:integration). Board ranking, places and
// the weekly window are covered with fixtures in supabase/tests/database/social.test.sql.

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
  const email = `social-${randomUUID()}@example.test`;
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

const tinyJpeg = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9,
]).buffer;

afterAll(async () => {
  for (const id of userIds) {
    await admin.storage.from(avatarBucket).remove([avatarPath(id)]);
    await admin.auth.admin.deleteUser(id);
  }
});

describe('friends', () => {
  it('requests by code, accepts, shows pictures and removes', async () => {
    const ayesha = await signedInPlayer('Ayesha');
    const bilal = await signedInPlayer('Bilal');
    const code = await fetchFriendCode(bilal.client);
    expect(await fetchFriendCode(bilal.client)).toBe(code);

    expect(await requestFriend(ayesha.client, code)).toBe('sent');
    expect(await fetchFriends(bilal.client)).toMatchObject([
      { playerId: ayesha.id, displayName: 'Ayesha', state: 'incoming', avatarPath: null },
    ]);

    expect(await acceptFriend(bilal.client, ayesha.id)).toBe(true);
    expect(await acceptFriend(bilal.client, ayesha.id)).toBe(false);

    await uploadAvatar(bilal.client, bilal.id, tinyJpeg);
    const [friend] = await fetchFriends(ayesha.client);
    expect(friend).toMatchObject({
      playerId: bilal.id,
      state: 'friend',
      avatarPath: avatarPath(bilal.id),
    });
    const urls = await avatarUrls(ayesha.client, [avatarPath(bilal.id)]);
    expect(urls[avatarPath(bilal.id)]).toContain(avatarPath(bilal.id));

    await removeFriendship(ayesha.client, bilal.id);
    expect(await fetchFriends(ayesha.client)).toEqual([]);
    expect(await fetchFriends(bilal.client)).toEqual([]);
  });

  it('answers unknown and own codes without an error', async () => {
    const player = await signedInPlayer('Sana');
    expect(await requestFriend(player.client, 'ZZZZ2222')).toBe('not_found');
    expect(await requestFriend(player.client, await fetchFriendCode(player.client))).toBe('self');
  });
});

describe('leaderboards', () => {
  it('returns boards and places for a new player', async () => {
    const player = await signedInPlayer('Usman');
    const friends = await fetchLeaderboard(player.client, 'held', 'friends');
    expect(friends.every((entry) => entry.isMe)).toBe(true);
    await expect(fetchLeaderboard(player.client, 'week', 'all', 'lahore')).resolves.toBeInstanceOf(
      Array,
    );
    const places = await fetchPlaces(player.client, 'held');
    expect(places.map((place) => place.id)).toContain('lahore');
    expect(places[0]?.kind).toBe('country');
  });
});
