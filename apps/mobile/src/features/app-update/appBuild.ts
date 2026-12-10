import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { AppBuild } from './updateCheck';

/**
 * This phone's build. `runtimeVersion` follows `version` (policy appVersion), so an update only ever reaches builds of
 * the same version and the config's version is the installed native one: no expo-application needed. Null on web or
 * if the version is missing (then nothing is compared or sent).
 */
export function currentAppBuild(): AppBuild | null {
  const version = Constants.expoConfig?.version;
  if (!version || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return null;
  return { platform: Platform.OS, version };
}
