import 'tsx/cjs'; // lets Expo's config loader require the TS env module below
import type { ConfigContext, ExpoConfig } from 'expo/config';

import { withAndroidDialogTheme } from './plugins/withAndroidDialogTheme';
import { withLocalCleartext } from './plugins/withLocalCleartext';
import { parsePublicEnv } from './src/lib/publicEnv';
import { brand, colors } from './src/theme/colors';

// Fails the build early (names only, no values) if apps/mobile/.env has a missing or malformed EXPO_PUBLIC_* var.
const env = parsePublicEnv(process.env);

const BUNDLE_ID = 'com.qabza.app';

// Google sign-in on iOS returns to the app through its iOS client's reversed id; Android needs no URL scheme.
const googleIosUrlScheme = env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.split('.').reverse().join('.');

const googleSignInPlugin: [string, { iosUrlScheme: string }][] = googleIosUrlScheme
  ? [['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme }]]
  : [];

// Source maps go to Sentry only from EAS builds that have SENTRY_AUTH_TOKEN (an EAS secret); local builds skip it.
const sentryPlugin: [string, Record<string, unknown>] = [
  '@sentry/react-native/expo',
  {
    organization: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    url: 'https://sentry.io/',
    disableAutoUpload: process.env.SENTRY_AUTH_TOKEN === undefined,
  },
];

const baseConfig = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Qabza',
  slug: 'qabza',
  scheme: 'qabza',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  // Dark + light, following the system setting (DESIGN.md §1).
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    icon: './assets/expo.icon',
    // Sign in with Apple (step 27) needs a paid Apple developer account; off until EXPO_PUBLIC_APPLE_SIGN_IN=on.
    usesAppleSignIn: env.EXPO_PUBLIC_APPLE_SIGN_IN === 'on',
    supportsTablet: false,
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      backgroundColor: brand.indigo,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Watch imports (step 26): read workouts (with their routes, one prompt per workout) from Health Connect, only
    // after the player turns the source on in Account → Watches and apps.
    permissions: ['android.permission.health.READ_EXERCISE'],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-sqlite',
    '@rnmapbox/maps',
    // Health Connect (step 26) needs Android 8+; its plugin adds the permission-rationale intent and alias.
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
    'react-native-health-connect',
    ...(env.EXPO_PUBLIC_APPLE_SIGN_IN === 'on' ? ['expo-apple-authentication'] : []),
    ...googleSignInPlugin,
    sentryPlugin,
    // English + Urdu (step 18). RTL stays supported; the app sets the direction itself from the chosen language
    // (I18nManager.forceRTL + reload), and supportedLocales lets iOS treat Urdu as a language the app has.
    ['expo-localization', { supportsRTL: true, supportedLocales: ['en', 'ur'] }],
    [
      'expo-location',
      {
        // Background location only records a running activity: Android shows a foreground-service notification,
        // iOS the blue location indicator. Asked at the first activity, never at launch.
        locationWhenInUsePermission:
          'Qabza shows where you are on the map and records your route during an activity. Other players never see your location.',
        locationAlwaysAndWhenInUsePermission:
          'Qabza keeps recording your activity when your phone is locked. It records only while an activity is running.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
        // Motion hints (step 19): on foot / cycling / in vehicle per stretch, asked behind our own rationale screen.
        // The samples are read by modules/qabza-motion; only a per-segment hint goes with the upload.
        isAndroidMotionActivityEnabled: true,
        motionUsagePermission:
          'Qabza checks whether you were on foot, cycling or in a vehicle while recording, so vehicle trips don’t claim territory.',
      },
    ],
    // Profile picture (step 23): picked from the library only (Android's photo picker needs no permission).
    [
      'expo-image-picker',
      {
        photosPermission: 'Qabza uses the photo you choose as your profile picture.',
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: colors.light.background,
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
        dark: { backgroundColor: brand.indigo, image: './assets/images/splash-icon.png' },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});

// Our own plugins are functions, which the `plugins` list type doesn't take: apply them by wrapping.
export default (context: ConfigContext): ExpoConfig =>
  withLocalCleartext(
    withAndroidDialogTheme(baseConfig(context), {
      light: { accent: colors.light.accent, surface: colors.light.surface },
      dark: { accent: colors.dark.accent, surface: colors.dark.surface },
    }),
    { supabaseUrl: env.EXPO_PUBLIC_SUPABASE_URL },
  );
