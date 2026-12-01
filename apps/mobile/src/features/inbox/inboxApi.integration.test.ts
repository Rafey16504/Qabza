import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { uploadTrail } from '@/features/activity/activityApi';
import { fetchCaptureResult } from '@/features/activity/captureApi';
import { fetchActivityPage, noActivityFilter, renameActivity } from '@/features/history/historyApi';
import type { QabzaClient } from '@/lib/supabase';

import { dismissInbox, fetchInbox } from './inboxApi';

// Search, rename and the inbox end to end against the local stack (npm run test:integration): upload → capture
// worker → my_inbox / my_activities. Synthetic coordinates near Gwadar, away from other tests and seeded data.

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
  const email = `inbox-${randomUUID()}@example.test`;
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

describe('activities search, rename and inbox (local stack)', () => {
  it('finds, renames and dismisses only the player own activities', async () => {
    const player = await signedInPlayer();
    const other = await signedInPlayer();
    const lat = 25.12 + Math.random() * 0.05;
    const lng = 62.32 + Math.random() * 0.05;
    // Every fix from a mock-location app: stored without a trail, flagged, earns nothing.
    const tiny = await uploadTrail(player, walk(lat, lng, 2, 30, 'Tiny stroll', true));
    const real = await uploadTrail(player, walk(lat + 0.01, lng, 1, 120, 'Harbour walk'));
    await waitForCapture(player, tiny.id);
    await waitForCapture(player, real.id);

    const found = await fetchActivityPage(player, null, {
      filter: { ...noActivityFilter, search: 'harbour' },
    });
    expect(found.activities.map((a) => a.id)).toEqual([real.id]);
    const runs = await fetchActivityPage(player, null, {
      filter: { ...noActivityFilter, type: 'run' },
    });
    expect(runs.activities).toEqual([]);

    expect(await renameActivity(player, tiny.id, '  Corner shop  ')).toBe('Corner shop');
    await expect(renameActivity(other, tiny.id, 'Mine')).rejects.toMatchObject({ code: 'P0002' });
    await expect(renameActivity(player, tiny.id, '   ')).rejects.toThrow();

    const inbox = await fetchInbox(player);
    expect(inbox.map((i) => [i.id, i.reason, i.name, i.flags])).toEqual([
      [tiny.id, 'flagged', 'Corner shop', ['mock_location']],
    ]);
    expect(await fetchInbox(other)).toEqual([]);

    expect(await dismissInbox(other, [tiny.id])).toBe(0);
    expect(await dismissInbox(player, [tiny.id])).toBe(1);
    expect(await fetchInbox(player)).toEqual([]);
  }, 120_000);
});
