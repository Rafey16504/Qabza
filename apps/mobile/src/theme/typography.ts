import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import type { TextStyle } from 'react-native';

import { colors } from './colors';

// Space Grotesk (SIL OFL) for headings and numbers: the "scoreboard" voice. Body copy stays in the system font,
// which reads best at small sizes and covers Urdu script. Families are loaded by name in the root layout; a
// custom family sets the weight, so these styles never set fontWeight.
export const fontAssets = {
  'Display-Medium': SpaceGrotesk_500Medium,
  'Display-SemiBold': SpaceGrotesk_600SemiBold,
  'Display-Bold': SpaceGrotesk_700Bold,
} as const;

const display = {
  medium: 'Display-Medium',
  semibold: 'Display-SemiBold',
  bold: 'Display-Bold',
} as const satisfies Record<string, keyof typeof fontAssets>;

const numbers: TextStyle = { fontVariant: ['tabular-nums'] };

/** Named text styles. Line heights are set so big numbers never clip (Android) and large text wraps cleanly. */
export const type = {
  display: { fontFamily: display.bold, fontSize: 34, lineHeight: 40, color: colors.text },
  title: { fontFamily: display.bold, fontSize: 24, lineHeight: 30, color: colors.text },
  heading: { fontFamily: display.semibold, fontSize: 20, lineHeight: 26, color: colors.text },
  body: { fontSize: 17, lineHeight: 24, color: colors.text },
  bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
  label: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  labelStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.text },
  caption: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  button: { fontFamily: display.semibold, fontSize: 17, lineHeight: 22, color: colors.text },
  buttonLarge: { fontFamily: display.bold, fontSize: 22, lineHeight: 28, color: colors.text },
  metric: {
    fontFamily: display.semibold,
    fontSize: 26,
    lineHeight: 34,
    color: colors.text,
    ...numbers,
  },
  metricLarge: {
    fontFamily: display.bold,
    fontSize: 72,
    lineHeight: 84,
    color: colors.text,
    ...numbers,
  },
  /** The unit after a metric ("km", "/km"): same baseline, quieter. */
  metricUnit: { fontFamily: display.medium, fontSize: 15, lineHeight: 34, color: colors.textMuted },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
