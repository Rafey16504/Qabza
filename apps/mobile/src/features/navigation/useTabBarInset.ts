import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme';

/** The Android floating bar's pill height and its gap to the screen's bottom edge. */
export const floatingTabBarHeightPt = 64;
export const floatingTabBarGapPt = spacing.sm;

/**
 * How far a tab screen's content must stay from the bottom edge to clear the tab bar. Android's bar floats over the
 * screen (FloatingTabBar), so content pads by the pill and its gap. iOS's native bar floats too, but the system
 * already counts it in the safe area of a tab's screen.
 */
export function useTabBarInset(): number {
  const { bottom } = useSafeAreaInsets();
  if (process.env.EXPO_OS !== 'android') return bottom;
  return bottom + floatingTabBarGapPt + floatingTabBarHeightPt;
}
