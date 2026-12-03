import type { ActivityType } from '@qabza/shared';
import {
  ExerciseType,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestExerciseRoute,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { z } from 'zod';

import { logCode } from '@/lib/logCode';

import type { RouteFix, SourceStatus, Workout, WorkoutRoute, WorkoutSource } from './workoutSource';

// The only file that imports react-native-health-connect (ESLint enforces it). Health Connect is Android-only; the
// library throws on iOS, so callers check Platform first (healthConnectSource is null there).

const readExercise = { accessType: 'read', recordType: 'ExerciseSession' } as const;

const exerciseTypes: Partial<Record<number, ActivityType>> = {
  [ExerciseType.WALKING]: 'walk',
  [ExerciseType.HIKING]: 'walk',
  [ExerciseType.RUNNING]: 'run',
  [ExerciseType.BIKING]: 'cycle',
};

// What the native side really sends (its TS types say a numeric enum and a Length; it sends strings and a
// LengthResult with 0 for "unknown"). Parsed here, at the boundary, so a library change fails loudly, not silently.
const locationSchema = z.object({
  time: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  horizontalAccuracy: z.object({ inMeters: z.number() }).nullish(),
});
const sessionSchema = z.object({
  startTime: z.string(),
  endTime: z.string(),
  exerciseType: z.number(),
  title: z.string().nullish(),
  metadata: z.object({ id: z.string().min(1), dataOrigin: z.string().min(1) }),
  exerciseRoute: z
    .object({
      type: z.enum(['DATA', 'NO_DATA', 'CONSENT_REQUIRED']),
      route: z.array(locationSchema),
    })
    .nullish(),
});

function toFixes(locations: z.infer<typeof locationSchema>[]): RouteFix[] {
  return locations.map((location) => {
    const accuracy = location.horizontalAccuracy?.inMeters ?? 0;
    return {
      tsMs: Date.parse(location.time),
      lat: location.latitude,
      lng: location.longitude,
      accuracyM: accuracy > 0 ? accuracy : null,
    };
  });
}

function toRoute(route: z.infer<typeof sessionSchema>['exerciseRoute']): WorkoutRoute {
  if (!route || route.type === 'NO_DATA') return { kind: 'none' };
  if (route.type === 'CONSENT_REQUIRED') return { kind: 'needsConsent' };
  return { kind: 'fixes', fixes: toFixes(route.route) };
}

function toWorkout(raw: unknown): Workout | null {
  const parsed = sessionSchema.safeParse(raw);
  if (!parsed.success) {
    console.warn('Unreadable Health Connect session');
    return null;
  }
  const session = parsed.data;
  return {
    recordId: session.metadata.id,
    appId: session.metadata.dataOrigin,
    type: exerciseTypes[session.exerciseType] ?? null,
    startedAtMs: Date.parse(session.startTime),
    endedAtMs: Date.parse(session.endTime),
    title: session.title ?? null,
    route: toRoute(session.exerciseRoute),
  };
}

async function ready(): Promise<boolean> {
  if ((await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE) return false;
  return initialize();
}

async function status(): Promise<SourceStatus> {
  const sdk = await getSdkStatus();
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needsUpdate';
  if (sdk !== SdkAvailabilityStatus.SDK_AVAILABLE) return 'unavailable';
  if (!(await initialize())) return 'unavailable';
  const granted = await getGrantedPermissions();
  const canRead = granted.some(
    (permission) => permission.accessType === 'read' && permission.recordType === 'ExerciseSession',
  );
  return canRead ? 'ready' : 'noAccess';
}

async function requestAccess(): Promise<boolean> {
  if (!(await ready())) return false;
  const granted = await requestPermission([readExercise]);
  return granted.some(
    (permission) => permission.accessType === 'read' && permission.recordType === 'ExerciseSession',
  );
}

async function workouts(fromMs: number, toMs: number): Promise<Workout[]> {
  if (!(await ready())) return [];
  const found: Workout[] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords('ExerciseSession', {
      timeRangeFilter: {
        operator: 'between',
        startTime: new Date(fromMs).toISOString(),
        endTime: new Date(toMs).toISOString(),
      },
      ascendingOrder: true,
      pageSize: 50,
      ...(pageToken !== undefined && { pageToken }),
    });
    for (const record of page.records) {
      const workout = toWorkout(record);
      if (workout) found.push(workout);
    }
    // The last page's token is missing, empty or null (Android sends null, despite the type): stop on any of them,
    // or the next request starts over at the first page and the sync never ends.
    const next: unknown = page.pageToken;
    pageToken = typeof next === 'string' && next !== '' ? next : undefined;
  } while (pageToken !== undefined);
  return found;
}

async function askForRoute(recordId: string): Promise<RouteFix[] | null> {
  try {
    const locations = z.array(locationSchema).parse(await requestExerciseRoute(recordId));
    return toFixes(locations);
  } catch (error) {
    // Saying no rejects the promise; so does a broken route. Either way this workout has no route for us.
    logCode('Route request declined or failed', error);
    return null;
  }
}

export const healthConnectSource: WorkoutSource | null =
  process.env.EXPO_OS === 'android'
    ? {
        id: 'health_connect',
        status,
        requestAccess,
        workouts,
        askForRoute,
        openSettings: openHealthConnectSettings,
      }
    : null;
