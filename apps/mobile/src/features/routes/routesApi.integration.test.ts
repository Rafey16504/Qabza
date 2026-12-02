import { randomUUID } from 'node:crypto';

import type { Database, RoutePosition } from '@qabza/shared';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';

import { addZone } from '@/features/privacy/privacyApi';
import { en } from '@/i18n/strings/en';
import type { QabzaClient } from '@/lib/supabase';

import { buildLoop } from './autoLoop';
import { toPath } from './routeDraft';
import {
  deleteRoute,
  fetchMyRoutes,
  projectRouteCapture,
  renameRoute,
  routeErrorMessage,
  saveRoute,
} from './routesApi';

// Planned routes end to end against the local stack (npm run test:integration). Synthetic coordinates in Sukkur,
// away from any locally seeded city and other tests.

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
  const email = `routes-${randomUUID()}@example.test`;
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

// ~950 m east, and a closed ~200 m square.
const line: RoutePosition[] = [
  [68.85, 27.7],
  [68.8596, 27.7],
];
const square: RoutePosition[] = [
  [68.9, 27.7],
  [68.902, 27.7],
  [68.902, 27.702],
  [68.9, 27.702],
  [68.9, 27.7],
];

afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe('planned routes (local stack)', () => {
  it('saves, lists, renames and deletes only the player own routes', async () => {
    const player = await signedInPlayer();
    const other = await signedInPlayer();
    const id = await saveRoute(player, {
      name: ' Bund road ',
      activityType: 'walk',
      snapped: false,
      path: line,
    });
    await saveRoute(player, { name: 'Block', activityType: 'run', snapped: true, path: square });

    const routes = await fetchMyRoutes(player);
    expect(routes.map((r) => r.name)).toEqual(['Block', 'Bund road']);
    const saved = routes.find((r) => r.id === id);
    expect(saved?.distanceM).toBeGreaterThan(900);
    expect(saved?.loopClosed).toBe(false);
    expect(saved?.lines[0]?.[0]).toEqual({ latitude: 27.7, longitude: 68.85 });
    expect(routes.find((r) => r.name === 'Block')?.loopClosed).toBe(true);

    expect(await fetchMyRoutes(other)).toEqual([]);
    await expect(renameRoute(other, id, 'Mine')).rejects.toMatchObject({ code: 'P0002' });
    await deleteRoute(other, id);
    expect(await fetchMyRoutes(player)).toHaveLength(2);

    expect(await renameRoute(player, id, ' Canal ')).toBe('Canal');
    await deleteRoute(player, id);
    expect((await fetchMyRoutes(player)).map((r) => r.name)).toEqual(['Block']);
  });

  it('projects a line on unclaimed ground as all new, and a loop with its area', async () => {
    const player = await signedInPlayer();
    const straight = await projectRouteCapture(player, line, 'walk');
    expect(straight.newM2).toBeGreaterThan(0);
    expect(straight.newM2).toBe(straight.coveredM2);
    expect(straight.takenM2 + straight.mineM2).toBe(0);
    expect(straight.loopClosed).toBe(false);

    const loop = await projectRouteCapture(player, square, 'run');
    expect(loop.loopClosed).toBe(true);
    expect(loop.loopAreaM2).toBeGreaterThan(30_000);
  });

  it('refuses a route inside a privacy zone with its own message', async () => {
    const player = await signedInPlayer();
    await addZone(player, { lat: 27.7, lng: 68.95, radiusM: 300, label: '' });
    const failure = await saveRoute(player, {
      name: 'Home',
      activityType: 'walk',
      snapped: false,
      path: [
        [68.95, 27.7],
        [68.951, 27.7],
      ],
    }).catch((error: unknown) => error);
    expect(routeErrorMessage(failure, en)).toBe(en.routes.errors.inZones);
  });
});

describe('auto-built loops', () => {
  it('projects and saves a built loop as a closed loop', async () => {
    const player = await signedInPlayer();
    // A router that walks straight between the waypoints (no Mapbox call in tests).
    const loop = await buildLoop(
      {
        path: (points) => Promise.resolve(points),
        project: (l) => projectRouteCapture(player, toPath(l), 'run'),
      },
      {
        start: { latitude: 27.75, longitude: 68.95 },
        targetM: 2000,
        preferNewLand: true,
        seedDeg: 0,
      },
    );
    expect(loop.projection?.loopClosed).toBe(true);
    expect(loop.projection?.newM2).toBeGreaterThan(0);
    await saveRoute(player, {
      name: 'Loop',
      activityType: 'run',
      snapped: true,
      path: toPath(loop.line),
    });
    const [saved] = await fetchMyRoutes(player);
    expect(saved?.loopClosed).toBe(true);
    expect(saved?.distanceM).toBeCloseTo(loop.distanceM, -2);
  });
});
