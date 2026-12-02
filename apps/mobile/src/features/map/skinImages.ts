import type { ImageSourcePropType } from 'react-native';

import stripesDark from '../../../assets/skins/stripes-dark.png';
import stripesLight from '../../../assets/skins/stripes-light.png';
import dotsDark from '../../../assets/skins/dots-dark.png';
import dotsLight from '../../../assets/skins/dots-light.png';
import chevronsDark from '../../../assets/skins/chevrons-dark.png';
import chevronsLight from '../../../assets/skins/chevrons-light.png';
import jaaliDark from '../../../assets/skins/jaali-dark.png';
import jaaliLight from '../../../assets/skins/jaali-light.png';
import phoolDark from '../../../assets/skins/phool-dark.png';
import phoolLight from '../../../assets/skins/phool-light.png';

import type { PatternSkinId } from './skins';

// The pattern tiles (1x/2x/3x, picked by density), from scripts/skin_patterns.py. Kept apart from skins.ts so unit
// tests never load image assets.
export const skinTiles: Record<PatternSkinId, Record<'dark' | 'light', ImageSourcePropType>> = {
  stripes: { dark: stripesDark, light: stripesLight },
  dots: { dark: dotsDark, light: dotsLight },
  chevrons: { dark: chevronsDark, light: chevronsLight },
  jaali: { dark: jaaliDark, light: jaaliLight },
  phool: { dark: phoolDark, light: phoolLight },
};
