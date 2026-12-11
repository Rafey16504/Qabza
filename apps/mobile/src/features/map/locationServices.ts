import { enableNetworkProviderAsync, hasServicesEnabledAsync } from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

// The phone's own Location switch, apart from the app's permission. With it off no fix ever comes, and expo-location
// silently skips asking for them, so anything that needs location checks it first.

const recheckMs = 2_000;
/** After "Turn on" Android takes a moment to report the switch as on: look again this often, this many times. */
const turnOnPollMs = 250;
const turnOnPolls = 20;

/** A switch we can't read counts as on: it never blocks recording. */
export async function locationServicesOn(): Promise<boolean> {
  return hasServicesEnabledAsync().catch(() => true);
}

/**
 * Makes sure Location is on, asking for it when it isn't: Android shows its own "turn on" dialog over the app; iOS
 * has none, so Settings opens. Returns whether it's on now.
 */
export async function ensureLocationServices(): Promise<boolean> {
  if (await locationServicesOn()) return true;
  if (process.env.EXPO_OS !== 'android') {
    await Linking.openSettings();
    return false;
  }
  // Rejects when the player says no.
  const agreed = await enableNetworkProviderAsync().then(
    () => true,
    () => false,
  );
  if (!agreed) return locationServicesOn();
  for (let i = 0; i < turnOnPolls; i++) {
    if (await locationServicesOn()) return true;
    await new Promise((resolve) => setTimeout(resolve, turnOnPollMs));
  }
  return false;
}

/**
 * Whether the phone's Location is on, kept fresh while the app is open and `watch` is true (the quick-settings
 * switch doesn't send the app to the background, so it's polled).
 */
export function useLocationServices(watch: boolean): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!watch) return;
    let active = true;
    const read = () => {
      void locationServicesOn().then((next) => {
        if (active) setOn(next);
      });
    };
    read();
    const timer = setInterval(read, recheckMs);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [watch]);
  return on;
}
