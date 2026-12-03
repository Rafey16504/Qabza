import { withEntitlementsPlist, type ConfigPlugin } from 'expo/config-plugins';

/**
 * Expo applies expo-apple-authentication's plugin whenever the package is installed, which adds the Sign in with Apple
 * entitlement. A free Apple ID (xtool) can't sign it and the button is off without EXPO_PUBLIC_APPLE_SIGN_IN=on, so the
 * entitlement comes out unless sign-in is on.
 */
export const withoutAppleSignIn: ConfigPlugin<{ enabled: boolean }> = (config, { enabled }) => {
  if (enabled) return config;
  return withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['com.apple.developer.applesignin'];
    return mod;
  });
};
