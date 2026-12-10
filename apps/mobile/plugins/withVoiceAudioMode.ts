import { withInfoPlist, type ConfigPlugin } from 'expo/config-plugins';

/**
 * Voice directions (step 50) speak while a recording runs with the screen off, so iOS needs the "audio" background
 * mode next to expo-location's "location". The session is active only while a direction is spoken (QabzaVoiceModule),
 * which is the spoken-navigation use App Review accepts.
 */
export const withVoiceAudioMode: ConfigPlugin = (config) =>
  withInfoPlist(config, (mod) => {
    const modes = Array.isArray(mod.modResults.UIBackgroundModes)
      ? mod.modResults.UIBackgroundModes
      : [];
    if (!modes.includes('audio')) mod.modResults.UIBackgroundModes = [...modes, 'audio'];
    return mod;
  });
