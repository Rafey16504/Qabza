import type { ActivityType, TrailPoint } from '@qabza/shared';

/** Where an engine hands its fixes. Must persist them before doing anything else with them. */
export type PointSink = (points: TrailPoint[]) => Promise<void>;

export type BackgroundAccess = 'undetermined' | 'granted' | 'denied';

/**
 * The location source behind the recorder. expo-location today (expoLocationEngine.ts); a paid background
 * geolocation SDK can replace it by implementing this interface, nothing else.
 */
export interface RecorderEngine {
  /** Starts delivering fixes to the sink, continuing with the app backgrounded and the screen off. Call it while
   * the app is in the foreground (Android won't start a location foreground service from the background). */
  start(options: { activityType: ActivityType }): Promise<void>;
  stop(): Promise<void>;
  isRunning(): Promise<boolean>;
  /** Puts the engine's "recording" notice back as the app styles it (start does this itself; a launch that finds
   * the engine running, restarted by the system, calls it). */
  showNotice(): void;
  /** "Always" location. Not required to record (a foreground service / iOS background mode is enough), but it
   * keeps recording alive through more OEM battery savers, so it is asked once, at the first activity. */
  getBackgroundAccess(): Promise<BackgroundAccess>;
  requestBackgroundAccess(): Promise<BackgroundAccess>;
}
