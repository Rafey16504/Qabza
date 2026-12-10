import { randomUUID } from 'node:crypto';

import type { Database } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import type { QabzaClient } from '@/lib/supabase';

import { cellKey, project } from './claimGrid';
import { fetchMyCellsNear } from './landApi';

// The estimate's land (public.my_cells_near) end to end against the local stack (npm run test:integration). Synthetic
// cells in Sukkur, away from any locally seeded city and other tests.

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
  const email = `land-${randomUUID()}@example.test`;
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

afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe('my cells near a point (local stack)', () => {
  it('returns my cells around the point and nobody else’s', async () => {
    const me = await signedInPlayer();
    const rival = await signedInPlayer();
    const point = { lat: 27.7052, lng: 68.8574 };
    const at = project(point);
    const cx = Math.floor(at.x / 10);
    const cy = Math.floor(at.y / 10);
    const capturedAt = new Date().toISOString();
    const { error } = await admin.from('cells').insert([
      { cx, cy, owner_id: me.id, captured_at: capturedAt },
      { cx: cx + 1, cy, owner_id: me.id, captured_at: capturedAt },
      { cx: cx + 400, cy, owner_id: me.id, captured_at: capturedAt },
      { cx, cy: cy + 1, owner_id: rival.id, captured_at: capturedAt },
    ]);
    if (error) throw error;

    const cells = await fetchMyCellsNear(me.client, point, 500);
    expect([...cells].sort()).toEqual([cellKey(cx, cy), cellKey(cx + 1, cy)].sort());
    expect((await fetchMyCellsNear(rival.client, point, 500)).size).toBe(1);
    await expect(fetchMyCellsNear(me.client, point, 5000)).rejects.toMatchObject({
      code: '22023',
    });
  });
});
