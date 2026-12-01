import { useWindowDimensions } from 'react-native';

/**
 * A `flexBasis` for tiles that share a wrapping row, grown with the system font size: at normal text they sit side by
 * side; with large text each takes a row, so spaced-out uppercase labels ("ACTIVITIES") never break mid-word.
 */
export function useScaledBasis(basisPt: number): { flexBasis: number } {
  const { fontScale } = useWindowDimensions();
  return { flexBasis: basisPt * fontScale };
}
