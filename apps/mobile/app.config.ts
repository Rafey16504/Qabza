import 'tsx/cjs'; // lets Expo's config loader require the TS env module below
import type { ConfigContext, ExpoConfig } from 'expo/config';

import { withAndroidDialogTheme } from './plugins/withAndroidDialogTheme';
import { withHeldIntent } from './plugins/withHeldIntent';
import { withLocalCleartext } from './plugins/withLocalCleartext';
import { withoutAppleSignIn } from './plugins/withoutAppleSignIn';
import { withVoiceAudioMode } from './plugins/withVoiceAudioMode';
import { parsePublicEnv, parsePublicEnvLoosely } from './src/lib/publicEnv';
import { brand, colors } from './src/theme/colors';

// Fails the build early (names only, no values) if apps/mobile/.env has a missing or malformed EXPO_PUBLIC_* var.
// The EAS CLI reads this file locally without .env (in its own process, or via `expo config` with EXPO_NO_DOTENV)
// and bundles nothing then, so it gets a loose check; EAS builds (EAS_BUILD) and local builds or Metro keep the strict one.
const easCliRead =
  process.env.EAS_BUILD !== 'true' &&
  (process.env.EXPO_NO_DOTENV !== undefined ||
    process.argv.some((arg) => /[\\/]eas-cli[\\/]/.test(arg)));
const env = easCliRead ? parsePublicEnvLoosely(process.env) : parsePublicEnv(process.env);

const BUNDLE_ID = 'com.qabza.app';
// EAS project (expo.dev/accounts/abdulrafey16504/projects/qabza): builds, updates and env per profile (eas.json).
const EAS_PROJECT_ID = '0c04c345-8913-4638-8359-e72c68fd3d21';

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
    // The org lives in Sentry's EU region (DSN host ingest.de.sentry.io).
    url: 'https://de.sentry.io/',
    disableAutoUpload: process.env.SENTRY_AUTH_TOKEN === undefined,
  },
];

const baseConfig = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Qabza',
  slug: 'qabza',
  owner: 'abdulrafey16504',
  scheme: 'qabza',
  version: '0.10.0',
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
    // Recording Live Activity (step 29b): Lock Screen + Dynamic Island while an activity records, updated by the app
    // (no push). Its widget extension is targets/live-activity, added by @bacons/apple-targets.
    infoPlist: { NSSupportsLiveActivities: true },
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
    // Push (step 28): FCM config from the EAS file env var GOOGLE_SERVICES_JSON (never committed). Without it the
    // build still runs; it just can't get a push token.
    ...(process.env.GOOGLE_SERVICES_JSON
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
      : {}),
    // Watch imports (step 26): read workouts (with their routes, one prompt per workout) from Health Connect, only
    // after the player turns the source on in Account → Watches and apps. Health Connect shows its per-workout route
    // prompt only to apps that declare the route read permission (ROUTES on Android 15+, ROUTE on 14); without it every
    // route is refused unseen. Declaring grants nothing: the player still answers each prompt.
    permissions: [
      'android.permission.health.READ_EXERCISE',
      'android.permission.health.READ_EXERCISE_ROUTES',
      'android.permission.health.READ_EXERCISE_ROUTE',
    ],
    // Expo's template asks for "display over other apps"; nothing in Qabza draws over other apps. Only the main manifest
    // drops it: debug builds keep their own copy for the dev menu overlay.
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
  },
  plugins: [
    'expo-router',
    // The session key lives in the keychain without Face ID, so no Face ID purpose string.
    ['expo-secure-store', { faceIDPermission: false }],
    'expo-sqlite',
    '@rnmapbox/maps',
    // Health Connect (step 26) needs Android 8+; its plugin adds the permission-rationale intent and alias.
    ['expo-build-properties', { android: { minSdkVersion: 26 } }],
    'react-native-health-connect',
    // Apple Health (steps 29, 29b): reads watch workouts (with routes) when the player turns Apple Health on, and
    // saves their finished Qabza recordings (with routes) only when they turn that on; both in Account → Watches and
    // apps. No background delivery (syncs in the foreground).
    [
      '@kingstinct/react-native-healthkit',
      {
        NSHealthShareUsageDescription:
          'Qabza reads the walks, runs and rides your watch saves in Apple Health, with their routes, so they can claim territory. Only workouts after you turn this on.',
        NSHealthUpdateUsageDescription:
          'Qabza saves the walks, runs and rides you record in Qabza to Apple Health as workouts, with their routes, when you turn this on.',
        background: false,
      },
    ],
    // iOS app extensions from targets/ (step 29b: the recording Live Activity).
    '@bacons/apple-targets',
    ...(env.EXPO_PUBLIC_APPLE_SIGN_IN === 'on' ? ['expo-apple-authentication'] : []),
    ...googleSignInPlugin,
    sentryPlugin,
    // Push notifications (step 28): the icon is the monochrome adaptive layer, tinted with the brand magenta.
    [
      'expo-notifications',
      { icon: './assets/images/android-icon-monochrome.png', color: brand.magenta },
    ],
    // iPhone builds without APNs check the bell in iOS background refresh (step 53); registered only in that mode.
    'expo-background-task',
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
        locationAlwaysPermission:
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
  extra: { ...config.extra, eas: { projectId: EAS_PROJECT_ID } },
  // EAS Update (step 27): each build listens on its profile's channel (eas.json). Updates reach only builds with the
  // same `version`, so bump `version` with every native change (new native package, plugin or permission).
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  runtimeVersion: { policy: 'appVersion' },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});

// Our own plugins are functions, which the `plugins` list type doesn't take: apply them by wrapping.
export default (context: ConfigContext): ExpoConfig =>
  withoutAppleSignIn(
    withLocalCleartext(
      withAndroidDialogTheme(withHeldIntent(withVoiceAudioMode(baseConfig(context))), {
        light: { accent: colors.light.accent, surface: colors.light.surface },
        dark: { accent: colors.dark.accent, surface: colors.dark.surface },
      }),
      { supabaseUrl: env.EXPO_PUBLIC_SUPABASE_URL ?? '' },
    ),
    { enabled: env.EXPO_PUBLIC_APPLE_SIGN_IN === 'on' },
  );
