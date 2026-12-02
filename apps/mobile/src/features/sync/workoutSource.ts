import type { ActivityType } from '@qabza/shared';

// Provider-neutral view of a health store: Health Connect on Android, HealthKit on iOS. Only each source's own file
// (healthConnect.ts, healthKit.ts) touches its native library; everything else works on these types.

export type SourceId = 'health_connect' | 'healthkit';

/** Whether the store exists on this phone and Qabza may read workouts from it. */
export type SourceStatus = 'unavailable' | 'needsUpdate' | 'noAccess' | 'ready';

/** One route fix. accuracyM is null when the watch app didn't say. */
export interface RouteFix {
  tsMs: number;
  lat: number;
  lng: number;
  accuracyM: number | null;
}

/** The route as the store hands it over: the fixes, none, or "ask the player first" (one prompt per workout). */
export type WorkoutRoute =
  { kind: 'fixes'; fixes: RouteFix[] } | { kind: 'none' } | { kind: 'needsConsent' };

export interface Workout {
  /** The store's record id: stable, so a workout is looked at once. */
  recordId: string;
  /** The app that wrote it (Android package name, iOS bundle id); the store vouches for it. */
  appId: string;
  /** Null for anything that isn't a walk, run or ride (yoga, swimming, treadmill…). */
  type: ActivityType | null;
  startedAtMs: number;
  endedAtMs: number;
  title: string | null;
  route: WorkoutRoute;
}

export interface WorkoutSource {
  id: SourceId;
  status: () => Promise<SourceStatus>;
  /** Shows the store's own permission screen; true when reading workouts is allowed afterwards. */
  requestAccess: () => Promise<boolean>;
  /** Workouts that started in [fromMs, toMs], oldest first. `done` lists ones already handled: their routes may be left unread. */
  workouts: (fromMs: number, toMs: number, done: ReadonlySet<string>) => Promise<Workout[]>;
  /** Asks the player to share one workout's route (the store's prompt); null when they say no or can't be asked. */
  askForRoute: (recordId: string) => Promise<RouteFix[] | null>;
  /** Opens the store's settings, where access is removed. */
  openSettings: () => void;
}
