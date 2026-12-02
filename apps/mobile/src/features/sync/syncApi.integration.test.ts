import { randomUUID } from 'node:crypto';

import type { Database, TrailUpload } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { uploadTrail } from '@/features/activity/activityApi';
import type { QabzaClient } from '@/lib/supabase';

import { fetchImportApps } from './syncApi';
import { skipReasonForError } from './workoutImport';

// Watch imports against the local stack (npm run test:integration): the trusted list, an import stored with its
// source, and an overlap refused as "already recorded". Synthetic coordinates only.

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const url = env('SUPABASE_URL');
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient<Database>(url, env('SUPABASE_SECRET_KEY'), options);
const password = `pw-${randomUUID()}`;
let userId = '';
let client: QabzaClient;

const garmin = 'com.garmin.android.apps.connectmobile';
const t0 = Date.now() - 60 * 60_000;
const workout = (startMs: number, app = garmin): TrailUpload => ({
  clientId: randomUUID(),
  type: 'run',
  startedAtMs: startMs,
  endedAtMs: startMs + 60_000,
  points: [0, 1, 2].map((i) => ({
    tsMs: startMs + 1000 * (i + 1),
    lat: 31.5 + 0.001 * i,
    lng: 74.3,
    accuracyM: null,
    speedMps: null,
    mocked: false,
    segment: 0,
  })),
  name: 'Morning Run',
  source: { kind: 'health_connect', app },
});

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a refusal');
}

beforeAll(async () => {
  const email = `import-${randomUUID()}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  userId = data.user.id;
  client = createClient<Database>(url, env('SUPABASE_PUBLISHABLE_KEY'), options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
});

afterAll(async () => {
  if (userId) await admin.auth.admin.deleteUser(userId);
});

describe('watch imports', () => {
  it('lists the trusted apps', async () => {
    const apps = await fetchImportApps(client, 'health_connect');
    expect(apps.some((app) => app.appId === garmin && app.name === 'Garmin Connect')).toBe(true);
  });

  it('stores an import with its source, and a retry returns it', async () => {
    const upload = workout(t0);
    const first = await uploadTrail(client, upload);
    expect((await uploadTrail(client, upload)).id).toBe(first.id);
    const { data, error } = await client
      .from('activities')
      .select('source, source_app, name')
      .eq('id', first.id)
      .single();
    if (error) throw error;
    expect(data).toEqual({ source: 'health_connect', source_app: garmin, name: 'Morning Run' });
  });

  it('refuses an overlapping import as already recorded', async () => {
    const error = await caught(
      uploadTrail(client, workout(t0 + 30_000, 'com.sec.android.app.shealth')),
    );
    expect(skipReasonForError(error)).toBe('already_recorded');
  });

  it('refuses an app off the list for good', async () => {
    const error = await caught(
      uploadTrail(client, workout(t0 + 10 * 60_000, 'com.example.fakegps')),
    );
    expect(skipReasonForError(error)).toBe('invalid');
  });
});
