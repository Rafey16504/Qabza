import { Accuracy, getCurrentPositionAsync, getLastKnownPositionAsync } from 'expo-location';

import type { LatLng } from './types';

const recentFixMaxAgeMs = 60_000;
const recentFixMaxAccuracyM = 100;

/**
 * Where the player is now, once (foreground permission must already be granted): a recent cached fix when there is
 * one, else a fresh one. Null when location can't be read. Not for recording, which goes through RecorderEngine.
 */
export async function currentPosition(): Promise<LatLng | null> {
  try {
    const fix =
      (await getLastKnownPositionAsync({
        maxAge: recentFixMaxAgeMs,
        requiredAccuracy: recentFixMaxAccuracyM,
      })) ?? (await getCurrentPositionAsync({ accuracy: Accuracy.Balanced }));
    return { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
  } catch {
    return null;
  }
}
