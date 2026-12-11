import { useWindowDimensions } from 'react-native';

const largeFromFontScale = 1.3;

/** Whether the system text is so large that things side by side should stack, or their words break mid-word. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= largeFromFontScale;
}
