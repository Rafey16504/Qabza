// Image assets imported from code (Metro turns each into an image source; @2x / @3x variants are picked by density).
declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';

  const source: ImageSourcePropType;
  export default source;
}
