import { useEffect, useSyncExternalStore } from 'react';
import { z } from 'zod';

import type { LatLng } from '@/features/map/types';
import { readPreference, writePreference } from '@/lib/preferences';

import type { SavedRoute } from './routesApi';

// The route picked to follow while recording (Routes → Follow, shown in the Record tab's RouteSlot and drawn under the
// live trail). Kept on this phone under `qabza.followRoute`, so it survives an app restart mid-activity and works
// offline. Cleared on sign out with the other local location data.

const key = 'qabza.followRoute';

export interface FollowedRoute {
  id: string;
  name: string;
  distanceM: number;
  lines: LatLng[][];
}

const latLngSchema = z.object({ latitude: z.number(), longitude: z.number() });
const followedRouteSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    distanceM: z.number().nonnegative(),
    lines: z.array(z.array(latLngSchema)),
  })
  .nullable();

let current: FollowedRoute | null = null;
let loading: Promise<void> | null = null;
// A change made before the stored value loads wins over it.
let changed = false;
const listeners = new Set<() => void>();

function emit(next: FollowedRoute | null) {
  current = next;
  for (const listener of listeners) listener();
}

function load() {
  loading ??= readPreference(key, followedRouteSchema, null).then((stored) => {
    if (!changed) emit(stored);
  });
  return loading;
}

/** The followed route outside React (voice directions in the location task). */
export async function readFollowedRoute(): Promise<FollowedRoute | null> {
  await load();
  return current;
}

export function followRoute(route: SavedRoute | null): void {
  const next = route
    ? { id: route.id, name: route.name, distanceM: route.distanceM, lines: route.lines }
    : null;
  changed = true;
  emit(next);
  void writePreference(key, next);
}

/** Forget the followed route (sign out, account deletion): it is location data. */
export async function clearFollowedRoute(): Promise<void> {
  changed = true;
  emit(null);
  await writePreference(key, null);
}

export function useFollowedRoute(): FollowedRoute | null {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => current,
  );
}
