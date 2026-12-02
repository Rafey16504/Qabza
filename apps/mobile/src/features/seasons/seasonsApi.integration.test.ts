import { randomUUID } from 'node:crypto';

import type { Database } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { fetchLeaderboard } from '@/features/social/leaderboardApi';
import type { QabzaClient } from '@/lib/supabase';

import { fetchBadges, fetchCompetitions, fetchSkins, setTerritorySkin } from './seasonsApi';

// Seasons, competitions, badges and skins end to end against the local stack (npm run test:integration). Rankings,
// recorded results and unlocking are covered with fixtures in supabase/tests/database/seasons.test.sql.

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

async function signedInPlayer(name: string): Promise<QabzaClient> {
  const email = `seasons-${randomUUID()}@example.test`;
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
  return client;
}

afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe('seasons and competitions', () => {
  it('lists the running season first, then a weekly competition per city', async () => {
    const client = await signedInPlayer('Season Newcomer');
    const competitions = await fetchCompetitions(client);
    expect(competitions[0]?.kind).toBe('season');
    expect(competitions[0]?.myRank).toBeNull();
    const cities = competitions.filter((c) => c.kind === 'city_week');
    expect(cities.length).toBeGreaterThan(0);
    for (const city of cities) {
      expect(city.placeName?.ur).toBeTruthy();
      expect(city.endsAt.getTime()).toBeGreaterThan(Date.now());
    }
  });

  it('serves the season board', async () => {
    const client = await signedInPlayer('Season Reader');
    const entries = await fetchLeaderboard(client, 'season', 'all');
    expect(entries.every((entry) => !entry.isMe)).toBe(true);
  });

  it('lists badges and only lets a player use unlocked skins', async () => {
    const client = await signedInPlayer('Badge Hunter');
    const badges = await fetchBadges(client);
    expect(badges.length).toBeGreaterThan(0);
    expect(badges.every((badge) => !badge.earned)).toBe(true);

    const skins = await fetchSkins(client);
    expect(skins.find((skin) => skin.selected)?.id).toBe('plain');
    expect(await setTerritorySkin(client, 'stripes')).toBe(false);
    expect(await setTerritorySkin(client, 'plain')).toBe(true);
  });

  it('refuses signed-out callers', async () => {
    const anon = createClient<Database>(url, env('SUPABASE_PUBLISHABLE_KEY'), options);
    await expect(fetchCompetitions(anon)).rejects.toMatchObject({ code: '42501' });
  });
});
