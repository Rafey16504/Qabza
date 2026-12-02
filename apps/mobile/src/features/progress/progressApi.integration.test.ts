import { randomUUID } from 'node:crypto';

import type { Database } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { deleteAccount } from '@/features/auth/api';
import type { QabzaClient } from '@/lib/supabase';

import { avatarBucket, avatarPath, avatarUrl, removeAvatar, uploadAvatar } from './avatarApi';
import { fetchProgress, fetchRivals } from './progressApi';

// Progress and the profile picture end to end against the local stack (npm run test:integration). XP, streaks,
// rivals and bests are covered with fixtures in supabase/tests/database/progress.test.sql.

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

async function signedInPlayer(): Promise<{ client: QabzaClient; id: string }> {
  const email = `progress-${randomUUID()}@example.test`;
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
  return { client, id: data.user.id };
}

// The smallest valid JPEG header bytes; Storage checks the declared type and size, not the pixels.
const tinyJpeg = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9,
]).buffer;

async function storedAvatars(userId: string): Promise<number> {
  const { data, error } = await admin.storage.from(avatarBucket).list(userId);
  if (error) throw error;
  return data.length;
}

afterAll(async () => {
  for (const id of userIds) {
    await admin.storage.from(avatarBucket).remove([avatarPath(id)]);
    await admin.auth.admin.deleteUser(id);
  }
});

describe('progress', () => {
  it('starts a new player at level 1 with nothing done', async () => {
    const { client } = await signedInPlayer();
    const progress = await fetchProgress(client);
    expect(progress).toMatchObject({
      xp: 0,
      level: 1,
      levelXp: 0,
      nextLevelXp: 100,
      streakDays: 0,
      streakBonusPct: 0,
      areaHeldM2: 0,
    });
    expect(Object.values(progress.challenges)).toEqual([false, false, false, false]);
    expect(await fetchRivals(client)).toEqual([]);
  });
});

describe('avatar', () => {
  it('uploads, completes the challenge, signs a URL and removes', async () => {
    const { client, id } = await signedInPlayer();
    await uploadAvatar(client, id, tinyJpeg);
    expect((await fetchProgress(client)).challenges.profilePicture).toBe(true);
    expect(await avatarUrl(client, id)).toContain(avatarPath(id));

    await uploadAvatar(client, id, tinyJpeg); // replacing is allowed
    await removeAvatar(client, id);
    expect((await fetchProgress(client)).challenges.profilePicture).toBe(false);
    expect(await storedAvatars(id)).toBe(0);
  });

  it("refuses writes to another player's path, other types and big files", async () => {
    const { client, id } = await signedInPlayer();
    const other = await signedInPlayer();

    await expect(uploadAvatar(client, other.id, tinyJpeg)).rejects.toBeTruthy();
    const png = await client.storage
      .from(avatarBucket)
      .upload(avatarPath(id), tinyJpeg, { contentType: 'image/png' });
    expect(png.error).not.toBeNull();
    await expect(uploadAvatar(client, id, new ArrayBuffer(600 * 1024))).rejects.toBeTruthy();

    // Every signed-in player can see other players' pictures (step 24), never change them.
    await uploadAvatar(other.client, other.id, tinyJpeg);
    expect(await avatarUrl(client, other.id)).toContain(avatarPath(other.id));
    await expect(removeAvatar(client, other.id)).resolves.toBeUndefined();
    expect(await storedAvatars(other.id)).toBe(1);
  });

  it('is removed when the account is deleted', async () => {
    const { client, id } = await signedInPlayer();
    await uploadAvatar(client, id, tinyJpeg);
    await deleteAccount(client);
    expect(await storedAvatars(id)).toBe(0);
  });
});
