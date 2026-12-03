import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme';

/** The Android floating bar's pill height and its gap to the screen's bottom edge. */
export const floatingTabBarHeightPt = 64;
export const floatingTabBarGapPt = spacing.sm;

/**
 * Extra bottom padding a tab screen's scroll content needs to clear the tab bar. Android's bar floats over the screen
 * (FloatingTabBar), so content pads by the pill, its gap and the gesture area. iOS's native bar is counted by the
 * system: the tab's scroll view gets automatic content insets for the bar and the home indicator, so nothing is added.
 * Views floating over a full-screen map measure the iOS bar with NativeTabInsetProbe instead.
 */
export function useTabBarInset(): number {
  const { bottom } = useSafeAreaInsets();
  if (process.env.EXPO_OS !== 'android') return 0;
  return bottom + floatingTabBarGapPt + floatingTabBarHeightPt;
}
