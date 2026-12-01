import { AndroidConfig, withAndroidManifest, type ConfigPlugin } from 'expo/config-plugins';

/**
 * Release builds block plain-http requests, so a release APK pointed at the local Supabase stack (field tests over
 * `adb reverse`) could never upload. Only added when the Supabase URL is http; a store build uses https and keeps the
 * default block.
 */
export const withLocalCleartext: ConfigPlugin<{ supabaseUrl: string }> = (
  config,
  { supabaseUrl },
) => {
  if (!supabaseUrl.startsWith('http://')) return config;
  return withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:usesCleartextTraffic'] = 'true';
    return mod;
  });
};
