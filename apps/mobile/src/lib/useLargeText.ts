import { useWindowDimensions } from 'react-native';

import { largeFromFontScale } from './tileBasis';

/** Whether the system text is so large that things side by side should stack, or their words break mid-word. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= largeFromFontScale;
}
