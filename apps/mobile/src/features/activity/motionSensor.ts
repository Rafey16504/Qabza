import { requireOptionalNativeModule } from 'expo';
import * as Location from 'expo-location';
import { z } from 'zod';

import { logCode } from '@/lib/logCode';

import { motionSampleSchema, motionSpans, type MotionSpan } from './motionHints';
import { recorderConfig } from './recorderConfig';
import type { TimeRange } from './stepHints';

// The phone's motion sensor for the recorder. Permission goes through expo-location (Android ACTIVITY_RECOGNITION,
// iOS Motion & Fitness); the samples come from our local module (modules/qabza-motion), which keeps collecting in the
// background, where expo-location's own watcher pauses. The same module counts steps (step 48). Every call here is
// best effort: no motion data means no hints, never a failed recording.

interface QabzaMotionNative {
  startAsync: (intervalMs: number) => Promise<void>;
  stopAsync: () => Promise<void>;
  samplesAsync: (fromMs: number, toMs: number) => Promise<unknown>;
  clearAsync: (beforeMs: number) => Promise<void>;
  /** Missing in builds before step 48 (app 1.7.0). */
  stepCountsAsync?: (ranges: number[][]) => Promise<unknown>;
}

// Optional: a dev build made before this module existed simply records without hints.
const native = requireOptionalNativeModule<QabzaMotionNative>('QabzaMotion');

export type MotionAccess = 'checking' | 'unavailable' | 'ask' | 'blocked' | 'granted';

export async function getMotionAccess(): Promise<MotionAccess> {
  if (native === null) return 'unavailable';
  try {
    const permission = await Location.getMotionActivityPermissionsAsync();
    if (permission.granted) return 'granted';
    return permission.canAskAgain ? 'ask' : 'blocked';
  } catch (error) {
    logCode('Motion permission check failed', error);
    return 'unavailable';
  }
}

export async function requestMotionAccess(): Promise<MotionAccess> {
  if (native === null) return 'unavailable';
  try {
    await Location.requestMotionActivityPermissionsAsync();
  } catch (error) {
    logCode('Motion permission request failed', error);
  }
  return getMotionAccess();
}

/** Starts sampling for a running stretch, if the player allowed it. */
export async function startMotion(): Promise<void> {
  if (native === null || (await getMotionAccess()) !== 'granted') return;
  try {
    await native.startAsync(recorderConfig.motionUpdateIntervalMs);
  } catch (error) {
    logCode('Motion start failed', error);
  }
}

export async function stopMotion(): Promise<void> {
  if (native === null) return;
  try {
    await native.stopAsync();
  } catch (error) {
    logCode('Motion stop failed', error);
  }
}

/** The activity's motion spans (none when unavailable), then forgets the samples up to its end. */
export async function takeMotionSpans(startMs: number, endMs: number): Promise<MotionSpan[]> {
  if (native === null) return [];
  try {
    const raw = await native.samplesAsync(startMs, endMs);
    const samples = z.array(motionSampleSchema).safeParse(raw);
    return samples.success ? motionSpans(samples.data, startMs, endMs) : [];
  } catch (error) {
    logCode('Motion read failed', error);
    return [];
  } finally {
    await clearMotion(endMs);
  }
}

const stepCountsSchema = z.array(z.number().nonnegative()).nullable();

/**
 * Steps inside each time range (step 48), from the same module and permission: null when this phone can't count
 * them (no sensor, permission off, an older build) or the read failed. Never throws.
 */
export async function stepCounts(ranges: readonly TimeRange[]): Promise<number[] | null> {
  if (native?.stepCountsAsync === undefined || ranges.length === 0) return null;
  try {
    const parsed = stepCountsSchema.safeParse(
      await native.stepCountsAsync(ranges.map(([from, to]) => [from, to])),
    );
    return parsed.success && parsed.data?.length === ranges.length ? parsed.data : null;
  } catch (error) {
    logCode('Step count failed', error);
    return null;
  }
}

/** Forgets stored samples up to beforeMs (all of them by default: sign out, account deletion). */
export async function clearMotion(beforeMs = Number.MAX_SAFE_INTEGER): Promise<void> {
  if (native === null) return;
  try {
    await native.clearAsync(beforeMs);
  } catch (error) {
    logCode('Motion clear failed', error);
  }
}
