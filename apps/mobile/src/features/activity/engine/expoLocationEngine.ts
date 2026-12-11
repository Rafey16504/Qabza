import type { TrailPoint } from '@qabza/shared';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

// Plain modules only (not '@/theme' or the i18n barrel): this file loads before the router, in the headless task
// runtime too.
import { currentStrings } from '@/i18n/language';
import { brand } from '@/theme/colors';

import { recorderConfig } from '../recorderConfig';

import { noteFixBatch } from './fixTiming';
import { hideRecordingNotice, showRecordingNotice } from './recordingNotice';
import type { BackgroundAccess, PointSink, RecorderEngine } from './RecorderEngine';

const taskName = 'qabza-activity-location';

/** expo-location reports -1 / null for unknown speed and accuracy; the trail stores null. */
const known = (value: number | null | undefined) =>
  value === null || value === undefined || value < 0 ? null : value;

function toTrailPoint(location: Location.LocationObject): TrailPoint {
  return {
    tsMs: Math.round(location.timestamp),
    lat: location.coords.latitude,
    lng: location.coords.longitude,
    accuracyM: known(location.coords.accuracy),
    speedMps: known(location.coords.speed),
    mocked: location.mocked === true,
  };
}

// Android: the foreground service's notification, restyled by recordingNotice.ts (shade + lock screen, no sound,
// a tap opens the recorder). Shown only with the notification permission (asked once in the start flow).
function showNotice() {
  const t = currentStrings().record;
  showRecordingNotice({
    taskName,
    title: t.notificationTitle,
    body: t.notificationBody,
    channelName: t.notificationChannel,
    color: brand.magenta,
    deepLink: 'qabza://record',
  });
}

function toBackgroundAccess(response: Location.LocationPermissionResponse): BackgroundAccess {
  if (response.granted) return 'granted';
  return response.canAskAgain ? 'undetermined' : 'denied';
}

/**
 * Must run while the JS bundle first loads (index.ts imports the recorder before the router), so the task exists
 * when Android restarts the app headless to deliver fixes.
 */
export function createExpoLocationEngine(sink: PointSink): RecorderEngine {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    taskName,
    async ({ data, error }) => {
      if (error) {
        console.warn('Location task error', error.message);
        return;
      }
      noteFixBatch(data.locations.map((location) => location.timestamp));
      await sink(data.locations.map(toTrailPoint));
    },
  );

  return {
    async start() {
      await Location.startLocationUpdatesAsync(taskName, {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: recorderConfig.locationIntervalMs,
        distanceInterval: recorderConfig.locationDistanceIntervalM,
        // iOS tunes filtering for walking, running and cycling alike under Fitness.
        activityType: Location.LocationActivityType.Fitness,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: currentStrings().record.notificationTitle,
          notificationBody: currentStrings().record.notificationBody,
          notificationColor: brand.magenta,
          // Keep recording if the app is swiped away; the next launch offers resume or finish.
          killServiceOnDestroy: false,
        },
      });
      showNotice();
    },
    async stop() {
      if (!(await Location.hasStartedLocationUpdatesAsync(taskName))) return;
      try {
        await Location.stopLocationUpdatesAsync(taskName);
      } catch (error) {
        // Two callers can race to stop (the sink and a screen); only fail if it's still running.
        if (await Location.hasStartedLocationUpdatesAsync(taskName)) throw error;
      }
      hideRecordingNotice();
    },
    showNotice,
    isRunning: () => Location.hasStartedLocationUpdatesAsync(taskName),
    getBackgroundAccess: async () =>
      toBackgroundAccess(await Location.getBackgroundPermissionsAsync()),
    requestBackgroundAccess: async () =>
      toBackgroundAccess(await Location.requestBackgroundPermissionsAsync()),
  };
}
