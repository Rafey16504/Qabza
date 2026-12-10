import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { fetchMinVersion } from '@/features/app-update/minVersionApi';
import type { QabzaClient } from '@/lib/supabase';

import { uploadTrail } from './activityApi';
import { isPermanentUploadError } from './uploadPolicy';

// Runs uploadTrail against the local stack (npm run test:integration). Synthetic coordinates only.

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const url = env('SUPABASE_URL');
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient<Database>(url, env('SUPABASE_SECRET_KEY'), options);
const newClient = (): QabzaClient =>
  createClient<Database>(url, env('SUPABASE_PUBLISHABLE_KEY'), options);

const password = `pw-${randomUUID()}`;
const userIds: string[] = [];

async function signedInPlayer(): Promise<QabzaClient> {
  const email = `upload-${randomUUID()}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  userIds.push(data.user.id);
  const client = newClient();
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return client;
}

const t0 = Date.now() - 10 * 60_000;
const trail = (clientId = randomUUID()): TrailUpload => ({
  clientId,
  type: 'run',
  startedAtMs: t0,
  endedAtMs: t0 + 60_000,
  points: [0, 1, 2].map((i) => ({
    tsMs: t0 + 1000 * (i + 1),
    lat: 31.5 + 0.001 * i,
    lng: 74.3,
    accuracyM: 5,
    speedMps: 3,
    mocked: false,
    segment: 0,
  })),
});

describe('uploadTrail (local stack)', () => {
  let alice: QabzaClient;
  let bob: QabzaClient;

  beforeAll(async () => {
    alice = await signedInPlayer();
    bob = await signedInPlayer();
  });

  afterAll(async () => {
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  });

  it('stores a trail with a server-computed distance', async () => {
    const uploaded = await uploadTrail(alice, trail());
    expect(uploaded.status).toBe('pending');
    expect(uploaded.distanceM).toBeGreaterThan(215);
    expect(uploaded.distanceM).toBeLessThan(230);
  });

  it('is a no-op when the same client id is uploaded again', async () => {
    const upload = trail();
    const first = await uploadTrail(alice, upload);
    const again = await uploadTrail(alice, upload);
    expect(again.id).toBe(first.id);
    const { count } = await alice
      .from('activities')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', upload.clientId);
    expect(count).toBe(1);
  });

  it('stores the name and note, and drops a segment the phone says was in a vehicle', async () => {
    const base = trail();
    const upload: TrailUpload = {
      ...base,
      points: [
        ...base.points,
        ...base.points.map((p, i) => ({ ...p, tsMs: t0 + 10_000 + i * 1000, segment: 1 })),
      ],
      motion: [
        { segment: 0, kind: 'foot' },
        { segment: 1, kind: 'vehicle' },
      ],
      name: 'Evening run',
      note: 'Hot out',
    };
    const uploaded = await uploadTrail(alice, upload);
    const { data, error } = await alice
      .from('activities')
      .select('name, note, flags, point_count')
      .eq('id', uploaded.id)
      .single();
    expect(error).toBeNull();
    expect(data).toMatchObject({ name: 'Evening run', note: 'Hot out', point_count: 3 });
    expect(data?.flags).toContain('phone_vehicle');
  });

  it("never shows one player's trail to another", async () => {
    await uploadTrail(alice, trail());
    const { data, error } = await bob.from('activities').select('id, trail');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('rejects an invalid trail permanently', async () => {
    const upload = trail();
    const [a, b] = upload.points;
    const outOfOrder = { ...upload, points: a && b ? [b, a] : [] };
    const failure = await uploadTrail(alice, outOfOrder).catch((error: unknown) => error);
    expect(isPermanentUploadError(failure)).toBe(true);
  });

  it('accepts a build that sends its version, and reads the minimum signed out (step 56)', async () => {
    const min = await fetchMinVersion(newClient(), 'android');
    expect(min?.minVersion).toMatch(/^\d+\.\d+\.\d+$/);
    const uploaded = await uploadTrail(alice, trail(), { platform: 'android', version: '999.0.0' });
    expect(uploaded.status).toBe('pending');
  });

  it('refuses a signed-out caller with a retryable error', async () => {
    const failure = await uploadTrail(newClient(), trail()).catch((error: unknown) => error);
    expect(failure).toBeTruthy();
    expect(isPermanentUploadError(failure)).toBe(false);
  });
});
