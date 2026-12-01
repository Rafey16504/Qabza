import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { uploadTrail } from '@/features/activity/activityApi';
import { fetchActivityDetail } from '@/features/history/historyApi';
import { en } from '@/i18n/strings/en';
import type { QabzaClient } from '@/lib/supabase';

import { addZone, deleteZone, exportMyData, fetchZones, privacyErrorMessage } from './privacyApi';

// Privacy zones and the export end to end against the local stack (npm run test:integration). Synthetic coordinates
// in Multan, away from any locally seeded city and other tests.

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
  const email = `privacy-${randomUUID()}@example.test`;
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

// 300 fixes heading east from (lat, lng), 1.4 m and 1 s apart, an hour ago.
function walkEast(lat: number, lng: number): TrailUpload {
  const startMs = Date.now() - 3600_000;
  return {
    clientId: randomUUID(),
    type: 'walk',
    startedAtMs: startMs,
    endedAtMs: startMs + 301_000,
    points: Array.from({ length: 300 }, (_, i) => ({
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

afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe('privacy zones and export (local stack)', () => {
  it('adds, lists and removes only the player own zones, up to the limit', async () => {
    const player = await signedInPlayer();
    const other = await signedInPlayer();
    const first = await addZone(player, { lat: 30.2, lng: 71.47, radiusM: 200, label: ' Home ' });
    for (let i = 1; i < 5; i += 1) {
      await addZone(player, { lat: 30.2 + i * 0.05, lng: 71.47, radiusM: 100, label: '' });
    }

    const zones = await fetchZones(player);
    expect(zones).toHaveLength(5);
    expect(zones[0]).toMatchObject({ id: first, label: 'Home', radiusM: 200 });
    expect(zones[1]?.label).toBeNull();
    expect(await fetchZones(other)).toEqual([]);

    const sixth = addZone(player, { lat: 30.6, lng: 71.47, radiusM: 100, label: '' });
    await expect(sixth).rejects.toMatchObject({ code: '23514' });
    expect(privacyErrorMessage(await sixth.catch((e: unknown) => e), en)).toMatch(/most/);

    await deleteZone(other, first);
    expect(await fetchZones(player)).toHaveLength(5);
    await deleteZone(player, first);
    expect((await fetchZones(player)).map((z) => z.id)).not.toContain(first);
  });

  it('keeps a walk through a zone out of the stored route and exports the player data', async () => {
    const player = await signedInPlayer();
    const lat = 29.9 + Math.random() * 0.05;
    const lng = 71.2 + Math.random() * 0.05;
    // The zone sits on the middle of the walk (~210 m along a ~440 m line).
    const zoneLng = lng + 0.0000148 * 150;
    await addZone(player, { lat, lng: zoneLng, radiusM: 100, label: '' });
    const uploaded = await uploadTrail(player, walkEast(lat, lng));

    const detail = await fetchActivityDetail(player, uploaded.id);
    expect(detail?.segments).toHaveLength(2);
    // ~1.42 m per 0.0000148° here; nothing within 100 m of the zone centre.
    const metresPerDeg = 1.42 / 0.0000148;
    for (const point of detail?.segments.flat() ?? []) {
      expect(Math.abs(point.longitude - zoneLng) * metresPerDeg).toBeGreaterThan(99);
    }
    expect(detail?.movingS).toBe(299);

    const exported = JSON.parse(await exportMyData(player)) as {
      activities: { id: string; raw_fixes: unknown[][] | null }[];
      privacy_zones: unknown[];
    };
    expect(exported.privacy_zones).toHaveLength(1);
    expect(exported.activities.map((a) => a.id)).toEqual([uploaded.id]);
    expect(exported.activities[0]?.raw_fixes).toHaveLength(2);
  });
});
