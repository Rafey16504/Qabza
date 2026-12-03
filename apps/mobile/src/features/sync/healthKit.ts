import {
  AuthorizationRequestStatus,
  getRequestStatusForAuthorization,
  isHealthDataAvailable,
  queryWorkoutSamples,
  requestAuthorization,
  WorkoutActivityType,
  type WorkoutProxyTyped,
} from '@kingstinct/react-native-healthkit';
import type { ActivityType } from '@qabza/shared';
import { Linking } from 'react-native';
import { z } from 'zod';

import { logCode } from '@/lib/logCode';

import { healthKitAppId } from './workoutImport';
import type { RouteFix, SourceStatus, Workout, WorkoutRoute, WorkoutSource } from './workoutSource';

// The only file that imports @kingstinct/react-native-healthkit (ESLint enforces it). HealthKit is iOS-only (the
// library is a stub elsewhere); healthKitSource is null off iOS. Read-only: Qabza never writes to Apple Health.

const access = { toRead: ['HKWorkoutTypeIdentifier', 'HKWorkoutRouteTypeIdentifier'] } as const;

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
    try {
      result.push(await toWorkout(workout, !done.has(workout.uuid)));
    } catch (error) {
      logCode('HealthKit workout read failed', error);
    }
  }
  return result;
}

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
