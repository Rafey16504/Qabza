import {
  AuthorizationRequestStatus,
  AuthorizationStatus,
  authorizationStatusFor,
  getRequestStatusForAuthorization,
  isHealthDataAvailable,
  queryWorkoutSamples,
  requestAuthorization,
  saveWorkoutSample,
  WorkoutActivityType,
  type WorkoutProxyTyped,
} from '@kingstinct/react-native-healthkit';
import type { ActivityType } from '@qabza/shared';
import { Linking } from 'react-native';
import { z } from 'zod';

import { logCode } from '@/lib/logCode';

import { canWriteToHealth, type HealthWorkout } from './healthWorkout';
import { healthKitAppId, isQabzaWorkout } from './workoutImport';
import type { RouteFix, SourceStatus, Workout, WorkoutRoute, WorkoutSource } from './workoutSource';

// The only file that imports @kingstinct/react-native-healthkit (ESLint enforces it). HealthKit is iOS-only (the
// library is a stub elsewhere); healthKitSource / healthKitWriter are null off iOS. Reading imports watch workouts;
// writing (opt-in, step 29b) saves the player's own finished recordings, never one that came from Health.

const access = { toRead: ['HKWorkoutTypeIdentifier', 'HKWorkoutRouteTypeIdentifier'] } as const;
const writeAccess = {
  toShare: ['HKWorkoutTypeIdentifier', 'HKWorkoutRouteTypeIdentifier'],
} as const;

const workoutTypes: Record<ActivityType, WorkoutActivityType> = {
  walk: WorkoutActivityType.walking,
  run: WorkoutActivityType.running,
  // Health has no walk + run workout; running is the closest, and its distance is the same walking + running total.
  hybrid: WorkoutActivityType.running,
  cycle: WorkoutActivityType.cycling,
};

const activityTypes: Partial<Record<WorkoutActivityType, ActivityType>> = {
  [WorkoutActivityType.walking]: 'walk',
  [WorkoutActivityType.hiking]: 'walk',
  [WorkoutActivityType.running]: 'run',
  [WorkoutActivityType.cycling]: 'cycle',
};

// What the native side hands over, parsed at the boundary so a library change fails loudly, not silently.
const locationSchema = z.object({
  date: z.date(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  horizontalAccuracy: z.number(),
});
const routesSchema = z.array(z.object({ locations: z.array(locationSchema) }));

function toFixes(locations: z.infer<typeof locationSchema>[]): RouteFix[] {
  return locations.map((location) => ({
    tsMs: location.date.getTime(),
    lat: location.latitude,
    lng: location.longitude,
    // Core Location marks an invalid fix with a negative accuracy.
    accuracyM: location.horizontalAccuracy > 0 ? location.horizontalAccuracy : null,
  }));
}

async function readRoute(workout: WorkoutProxyTyped): Promise<WorkoutRoute> {
  const parsed = routesSchema.safeParse(await workout.getWorkoutRoutes());
  if (!parsed.success) {
    console.warn('Unreadable HealthKit workout route');
    return { kind: 'none' };
  }
  // A paused workout can store its route in several pieces; they join in time order (routeToPoints sorts).
  const fixes = parsed.data.flatMap((route) => toFixes(route.locations));
  return fixes.length > 0 ? { kind: 'fixes', fixes } : { kind: 'none' };
}

async function toWorkout(workout: WorkoutProxyTyped, readRoutes: boolean): Promise<Workout> {
  const type = activityTypes[workout.workoutActivityType] ?? null;
  return {
    recordId: workout.uuid,
    appId: healthKitAppId(workout.sourceRevision.source.bundleIdentifier),
    type,
    startedAtMs: workout.startDate.getTime(),
    endedAtMs: workout.endDate.getTime(),
    // HealthKit workouts have no title; the auto name is used.
    title: null,
    // Routes are read only for new walks, runs and rides (the rest are ignored or already handled).
    route: type === null || !readRoutes ? { kind: 'none' } : await readRoute(workout),
  };
}

async function status(): Promise<SourceStatus> {
  if (!isHealthDataAvailable()) return 'unavailable';
  // Apple never tells an app whether reading was allowed (a "no" just reads nothing), only whether it has asked.
  const asked = await getRequestStatusForAuthorization(access);
  return asked === AuthorizationRequestStatus.unnecessary ? 'ready' : 'noAccess';
}

async function requestAccess(): Promise<boolean> {
  if (!isHealthDataAvailable()) return false;
  // True once the sheet was shown, whatever the player chose there (Apple keeps read choices private).
  return requestAuthorization(access);
}

async function workouts(
  fromMs: number,
  toMs: number,
  done: ReadonlySet<string>,
): Promise<Workout[]> {
  if (!isHealthDataAvailable()) return [];
  const found = await queryWorkoutSamples({
    filter: { date: { startDate: new Date(fromMs), endDate: new Date(toMs) } },
    limit: 0,
    ascending: true,
  });
  const result: Workout[] = [];
  for (const workout of found) {
    // Qabza's own recordings saved to Health are already on the server: skipping them here closes the loop.
    if (isQabzaWorkout(workout.sourceRevision.source.bundleIdentifier)) continue;
    try {
      result.push(await toWorkout(workout, !done.has(workout.uuid)));
    } catch (error) {
      logCode('HealthKit workout read failed', error);
    }
  }
  return result;
}

/** Whether Qabza may save workouts (unlike reading, Apple does tell apps this). */
function canWrite(): boolean {
  return (
    authorizationStatusFor('HKWorkoutTypeIdentifier') === AuthorizationStatus.sharingAuthorized &&
    authorizationStatusFor('HKWorkoutRouteTypeIdentifier') === AuthorizationStatus.sharingAuthorized
  );
}

async function requestWrite(): Promise<boolean> {
  if (!isHealthDataAvailable()) return false;
  await requestAuthorization(writeAccess);
  return canWrite();
}

async function saveWorkout(workout: HealthWorkout): Promise<void> {
  if (!canWriteToHealth(workout)) throw new Error('Only recorded activities go to Apple Health');
  const saved = await saveWorkoutSample(
    workoutTypes[workout.type],
    [],
    new Date(workout.startedAtMs),
    new Date(workout.endedAtMs),
    { distance: workout.distanceM },
    { HKExternalUUID: workout.clientId },
  );
  // Core Location's convention: a negative value means "not known" (Qabza stores no altitude or course).
  await saved.saveWorkoutRoute(
    workout.route.map((fix) => ({
      date: new Date(fix.tsMs),
      latitude: fix.lat,
      longitude: fix.lng,
      horizontalAccuracy: fix.accuracyM ?? -1,
      speed: fix.speedMps ?? -1,
      altitude: 0,
      verticalAccuracy: -1,
      course: -1,
    })),
  );
}

/** Saves finished Qabza recordings to Apple Health (opt-in in Account → Watches and apps). */
export interface HealthWriter {
  available: () => boolean;
  canWrite: () => boolean;
  /** Shows Apple's sheet; true when saving workouts and routes is allowed afterwards. */
  requestWrite: () => Promise<boolean>;
  saveWorkout: (workout: HealthWorkout) => Promise<void>;
}

export const healthKitWriter: HealthWriter | null =
  process.env.EXPO_OS === 'ios'
    ? { available: isHealthDataAvailable, canWrite, requestWrite, saveWorkout }
    : null;

export const healthKitSource: WorkoutSource | null =
  process.env.EXPO_OS === 'ios'
    ? {
        id: 'healthkit',
        status,
        requestAccess,
        workouts,
        // HealthKit hands routes over with the workout once reading routes is allowed: there's nothing to ask.
        askForRoute: () => Promise.resolve(null),
        openSettings: () => {
          void Linking.openURL('x-apple-health://');
        },
      }
    : null;
