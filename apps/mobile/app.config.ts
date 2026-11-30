import 'tsx/cjs'; // lets Expo's config loader require the TS env module below
import type { ConfigContext, ExpoConfig } from 'expo/config';

import { parsePublicEnv } from './src/lib/publicEnv';

// Fails the build early (names only, no values) if apps/mobile/.env has a missing or malformed EXPO_PUBLIC_* var.
parsePublicEnv(process.env);

const BUNDLE_ID = 'com.qabza.app';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Qabza',
  slug: 'qabza',
  scheme: 'qabza',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    icon: './assets/expo.icon',
    supportsTablet: false,
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    '@rnmapbox/maps',
    [
      'expo-location',
      {
        // Foreground only for now; step 6 turns on background location for recording.
        locationWhenInUsePermission:
          'Qabza shows where you are on the map while the app is open. Other players never see your location.',
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#208AEF',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
