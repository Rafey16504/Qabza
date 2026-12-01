import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { uploadTrail } from '@/features/activity/activityApi';
import { fetchCaptureResult, type CaptureResult } from '@/features/activity/captureApi';
import type { QabzaClient } from '@/lib/supabase';

import { fetchTerritories } from './territoryApi';

// Territory shapes end to end against the local stack (npm run test:integration): upload → capture worker →
// territory rebuild → viewport RPC. Synthetic coordinates in Karachi, away from any locally seeded Lahore city.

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

async function signedInPlayer(displayName: string): Promise<QabzaClient> {
  const email = `territory-${randomUUID()}@example.test`;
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
  const named = await client
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', data.user.id);
  if (named.error) throw named.error;
  return client;
}

// 150 fixes a second apart, ~1.4 m east each, an hour ago.
function street(lat: number, lng: number): TrailUpload {
  const n = 150;
  const startMs = Date.now() - 3600_000;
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

describe('territory shapes (local stack)', () => {
  it('shows a capture as shapes to its owner and to other players', async () => {
    const owner = await signedInPlayer('Zara');
    const other = await signedInPlayer('Omar');
    const lat = 24.8 + Math.random() * 0.1;
    const lng = 67.0 + Math.random() * 0.1;
    const uploaded = await uploadTrail(owner, street(lat, lng));
    const result = await waitForResult(owner, uploaded.id);
    expect(result.status).toBe('done');

    const viewport = {
      west: lng - 0.005,
      south: lat - 0.005,
      east: lng + 0.01,
      north: lat + 0.005,
      zoom: 16,
    };
    const [mine] = await fetchTerritories(owner, viewport);
    expect(mine?.isMine).toBe(true);
    expect(mine?.ownerName).toBe('Zara');
    expect(mine?.totalAreaM2).toBeCloseTo(result.newM2);
    expect(mine?.coordinates.length).toBeGreaterThan(0);

    const seenByOther = await fetchTerritories(other, viewport);
    expect(seenByOther).toHaveLength(1);
    expect(seenByOther[0]?.isMine).toBe(false);
    expect(seenByOther[0]?.ownerName).toBe('Zara');
    expect(seenByOther[0]?.coordinates).toEqual(mine?.coordinates);
  }, 90_000);

  it('rejects an invalid viewport and signed-out callers', async () => {
    const player = await signedInPlayer('Hina');
    await expect(
      fetchTerritories(player, { west: 67.1, south: 24.8, east: 67.0, north: 24.9, zoom: 14 }),
    ).rejects.toMatchObject({ code: '22023' });

    const signedOut = createClient<Database>(url, env('SUPABASE_PUBLISHABLE_KEY'), options);
    await expect(
      fetchTerritories(signedOut, { west: 67.0, south: 24.8, east: 67.1, north: 24.9, zoom: 14 }),
    ).rejects.toMatchObject({ code: '42501' });
  });
});
