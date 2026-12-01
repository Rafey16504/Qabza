import { BigShoulders_800ExtraBold, BigShoulders_900Black } from '@expo-google-fonts/big-shoulders';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import type { TextStyle } from 'react-native';

import type { Colors } from './colors';

// Three voices (DESIGN.md §4), all SIL OFL:
// - Big Shoulders 800/900: condensed sign-painter display for headings and the one big number on a screen.
// - Space Grotesk with tabular figures: numbers in rows, buttons, units (lines up like a mono, already loaded).
// - System font: body and labels; best at small sizes, follows the user's font, covers Urdu.
// Families are loaded by name in the root layout; a custom family sets the weight, so those styles never set
// fontWeight.
export const fontAssets = {
  'Display-ExtraBold': BigShoulders_800ExtraBold,
  'Display-Black': BigShoulders_900Black,
  'Numeric-Medium': SpaceGrotesk_500Medium,
  'Numeric-SemiBold': SpaceGrotesk_600SemiBold,
  'Numeric-Bold': SpaceGrotesk_700Bold,
} as const;

type FontFamily = keyof typeof fontAssets;
const font = (family: FontFamily) => family;
const numbers: TextStyle = { fontVariant: ['tabular-nums'] };
// Sign-painter headings are set in capitals; screen readers still get the sentence-case string.
const caps: TextStyle = { textTransform: 'uppercase' };

/** Named text styles in one scheme's colours. Line heights are set so big numbers never clip (Android). */
export function typeFor(c: Colors) {
  return {
    display: {
      fontFamily: font('Display-Black'),
      fontSize: 40,
      lineHeight: 48,
      color: c.text,
      ...caps,
    },
    title: {
      fontFamily: font('Display-ExtraBold'),
      fontSize: 32,
      lineHeight: 38,
      color: c.text,
      ...caps,
    },
    heading: {
      fontFamily: font('Display-ExtraBold'),
      fontSize: 24,
      lineHeight: 30,
      color: c.text,
      ...caps,
    },
    body: { fontSize: 17, lineHeight: 24, color: c.text },
    bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: c.text },
    label: { fontSize: 15, lineHeight: 21, color: c.textMuted },
    labelStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: c.text },
    caption: { fontSize: 13, lineHeight: 18, color: c.textMuted },
    /** Uppercase, letter-spaced label over a number or a section ("DISTANCE", "YOUR ACTIVITIES"). */
    overline: {
      fontFamily: font('Numeric-Medium'),
      fontSize: 13,
      lineHeight: 18,
      letterSpacing: 1.5,
      color: c.textMuted,
      ...caps,
    },
    button: { fontFamily: font('Numeric-SemiBold'), fontSize: 17, lineHeight: 22, color: c.text },
    buttonLarge: { fontFamily: font('Numeric-Bold'), fontSize: 22, lineHeight: 28, color: c.text },
    metric: {
      fontFamily: font('Numeric-SemiBold'),
      fontSize: 26,
      lineHeight: 34,
      color: c.text,
      ...numbers,
    },
    /** The biggest number on a screen (live distance, claimed area): display face, tabular figures. */
    metricLarge: {
      fontFamily: font('Display-Black'),
      fontSize: 84,
      lineHeight: 96,
      color: c.text,
      ...numbers,
    },
    /** The unit after a metric ("km", "/km"): same baseline, quieter. */
    metricUnit: {
      fontFamily: font('Numeric-Medium'),
      fontSize: 15,
      lineHeight: 34,
      color: c.textMuted,
    },
  } as const satisfies Record<string, TextStyle>;
}

export type TypeScale = ReturnType<typeof typeFor>;
export type TypeVariant = keyof TypeScale;
