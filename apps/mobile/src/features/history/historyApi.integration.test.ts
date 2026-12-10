import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { uploadTrail } from '@/features/activity/activityApi';
import { fetchCaptureResult, type CaptureResult } from '@/features/activity/captureApi';
import type { QabzaClient } from '@/lib/supabase';

import { fetchActivityDetail, fetchActivityPage, fetchProfileStats } from './historyApi';

// History and profile stats end to end against the local stack (npm run test:integration): upload → capture worker →
// list, detail and totals. Synthetic coordinates in Quetta, away from any locally seeded city and other tests.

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
  const email = `history-${randomUUID()}@example.test`;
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

// Two 60-fix segments heading east with a 5-minute pause between them, `hoursAgo` hours ago.
function pausedWalk(lat: number, lng: number, hoursAgo: number): TrailUpload {
  const startMs = Date.now() - hoursAgo * 3600_000;
  const fix = (i: number, segment: number, tsMs: number) => ({
    tsMs,
    lat,
    lng: lng + 0.0000148 * i,
    accuracyM: 5,
    speedMps: 1.4,
    mocked: false,
    segment,
  });
  const first = Array.from({ length: 60 }, (_, i) => fix(i, 0, startMs + 1000 * (i + 1)));
  const second = Array.from({ length: 60 }, (_, i) =>
    fix(60 + i, 1, startMs + 360_000 + 1000 * (i + 1)),
  );
  return {
    clientId: randomUUID(),
    type: 'walk',
    startedAtMs: startMs,
    endedAtMs: startMs + 420_000,
    points: [...first, ...second],
  };
}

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

describe('history and stats (local stack)', () => {
  it('lists, opens and totals only the player own activities', async () => {
    const player = await signedInPlayer();
    const other = await signedInPlayer();
    const lat = 30.18 + Math.random() * 0.05;
    const lng = 66.97 + Math.random() * 0.05;
    const older = await uploadTrail(player, pausedWalk(lat, lng, 3));
    const newer = await uploadTrail(player, pausedWalk(lat + 0.01, lng, 2));
    const result = await waitForResult(player, newer.id);
    await waitForResult(player, older.id);

    const first = await fetchActivityPage(player, null, { pageSize: 1 });
    expect(first.activities.map((a) => a.id)).toEqual([newer.id]);
    expect(first.done).toBe(false);
    const second = await fetchActivityPage(player, first.cursor, { pageSize: 1 });
    expect(second.activities.map((a) => a.id)).toEqual([older.id]);
    const third = await fetchActivityPage(player, second.cursor, { pageSize: 1 });
    expect(third.activities).toEqual([]);
    expect(third.done).toBe(true);

    const detail = await fetchActivityDetail(player, newer.id);
    expect(detail?.segments).toHaveLength(2);
    expect(detail?.movingS).toBe(118);
    expect(detail?.capture?.newM2).toBe(result.newM2);
    expect(detail?.claimedM2).toBe(result.newM2 + result.takenM2);

    const stats = await fetchProfileStats(player);
    expect(stats.activityCount).toBe(2);
    expect(stats.distanceM).toBeCloseTo(older.distanceM + newer.distanceM, 3);
    expect(stats.areaHeldM2).toBeGreaterThan(0);
    expect(stats.areaHeldM2 % 100).toBe(0);

    expect((await fetchActivityPage(other, null)).activities).toEqual([]);
    expect(await fetchActivityDetail(other, newer.id)).toBeNull();
    expect(await fetchProfileStats(other)).toEqual({
      areaHeldM2: 0,
      activityCount: 0,
      distanceM: 0,
      steps: 0,
    });
  }, 120_000);

  it('refuses signed-out callers', async () => {
    const signedOut = createClient<Database>(url, env('SUPABASE_PUBLISHABLE_KEY'), options);
    await expect(fetchProfileStats(signedOut)).rejects.toMatchObject({ code: '42501' });
  });

  it('shows why a partly mocked walk earned less (anti-cheat flags)', async () => {
    const player = await signedInPlayer();
    const walk = pausedWalk(30.24 + Math.random() * 0.05, 66.97 + Math.random() * 0.05, 1);
    const mocked: TrailUpload = {
      ...walk,
      points: walk.points.map((p, i) => ({ ...p, mocked: i >= 20 && i < 30 })),
    };
    const uploaded = await uploadTrail(player, mocked);
    const result = await waitForResult(player, uploaded.id);
    expect(result.flags).toEqual(['mock_location']);
    expect(result.coveredM2).toBeGreaterThan(0);

    const detail = await fetchActivityDetail(player, uploaded.id);
    expect(detail?.flags).toEqual(['mock_location']);
    // The first segment is split where the mocked fixes were.
    expect(detail?.segments).toHaveLength(3);
    const page = await fetchActivityPage(player, null);
    expect(page.activities[0]?.flags).toEqual(['mock_location']);
  });
});
