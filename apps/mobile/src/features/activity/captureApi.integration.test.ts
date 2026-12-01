import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import type { QabzaClient } from '@/lib/supabase';

import { uploadTrail } from './activityApi';
import { fetchCaptureResult, watchCaptureResult, type CaptureResult } from './captureApi';

// The capture worker (pg_cron, every 10 s) end to end against the local stack (npm run test:integration).
// Synthetic coordinates only; each run walks a fresh random street so leftover cells never interfere.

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

async function signedInPlayer(): Promise<QabzaClient> {
  const email = `capture-${randomUUID()}@example.test`;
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
  return client;
}

// 150 fixes a second apart, ~1.4 m east each, from a random point in Lahore; `startMs` sets when it was walked.
function street(lat: number, lng: number, startMs: number): TrailUpload {
  const n = 150;
  return {
    clientId: randomUUID(),
    type: 'walk',
    startedAtMs: startMs,
    endedAtMs: startMs + n * 1000,
    points: Array.from({ length: n }, (_, i) => ({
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

const randomSpot = (): { lat: number; lng: number } => ({
  lat: 31.4 + Math.random() * 0.2,
  lng: 74.2 + Math.random() * 0.2,
});

async function waitForResult(client: QabzaClient, activityId: string): Promise<CaptureResult> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const result = await fetchCaptureResult(client, activityId);
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('capture result did not arrive within 60 s');
}

afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe('capture worker (local stack)', () => {
  // Alice walked the street first, Bob an hour later; the uploads race. Whoever's upload lands first, Alice's walk is
  // captured first: she takes the whole street, and Bob, the more recent walk, takes the part he shares with it.
  it.each([
    ['earlier walk uploaded first', false],
    ['later walk uploaded first', true],
  ])(
    'captures overlapping activities in ended_at order (%s)',
    async (_name, laterFirst) => {
      const alice = await signedInPlayer();
      const bob = await signedInPlayer();
      const { lat, lng } = randomSpot();
      const t0 = Date.now() - 3 * 3600_000;
      const uploads: [QabzaClient, TrailUpload][] = [
        [alice, street(lat, lng, t0)],
        [bob, street(lat, lng + 0.0005, t0 + 3600_000)],
      ];
      if (laterFirst) uploads.reverse();
      const stored = await Promise.all(
        uploads.map(([client, trail]) => uploadTrail(client, trail)),
      );
      const [aliceActivity, bobActivity] = laterFirst ? [stored[1], stored[0]] : stored;
      if (!aliceActivity || !bobActivity) throw new Error('upload failed');

      const [aliceResult, bobResult] = await Promise.all([
        waitForResult(alice, aliceActivity.id),
        waitForResult(bob, bobActivity.id),
      ]);

      expect(aliceResult.status).toBe('done');
      expect(aliceResult.coveredM2).toBeGreaterThan(0);
      expect(aliceResult.newM2).toBe(aliceResult.coveredM2);
      expect(aliceResult.takenM2).toBe(0);
      expect(aliceResult.tooLateM2).toBe(0);
      expect(bobResult.status).toBe('done');
      expect(bobResult.takenM2).toBeGreaterThan(0);
      expect(bobResult.tooLateM2).toBe(0);
      expect(bobResult.newM2).toBeGreaterThan(0);
      expect(bobResult.newM2 + bobResult.takenM2).toBe(bobResult.coveredM2);

      const { data } = await bob
        .from('activities')
        .select('status')
        .eq('id', bobActivity.id)
        .single();
      expect(data?.status).toBe('done');
    },
    90_000,
  );

  it('delivers the result over Realtime and only to its owner', async () => {
    const carol = await signedInPlayer();
    const dave = await signedInPlayer();
    const { lat, lng } = randomSpot();
    const uploaded = await uploadTrail(carol, street(lat, lng, Date.now() - 3600_000));

    const result = await new Promise<CaptureResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('no Realtime result within 60 s'));
      }, 60_000);
      const stop = watchCaptureResult(
        carol,
        uploaded.id,
        (value) => {
          clearTimeout(timer);
          stop();
          resolve(value);
        },
        (error: unknown) => {
          clearTimeout(timer);
          stop();
          reject(error instanceof Error ? error : new Error('Realtime channel failed'));
        },
      );
    });
    expect(result.status).toBe('done');
    expect(result.newM2).toBeGreaterThan(0);

    expect(await fetchCaptureResult(dave, uploaded.id)).toBeNull();
  }, 90_000);
});
