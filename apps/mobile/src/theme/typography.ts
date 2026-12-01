import { BigShoulders_800ExtraBold, BigShoulders_900Black } from '@expo-google-fonts/big-shoulders';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  NotoNastaliqUrdu_400Regular,
  NotoNastaliqUrdu_700Bold,
} from '@expo-google-fonts/noto-nastaliq-urdu';
import type { TextStyle } from 'react-native';

import type { Colors } from './colors';

// Three voices (DESIGN.md §4), all SIL OFL, plus Urdu:
// - Big Shoulders 800/900: condensed sign-painter display for headings and the one big number on a screen.
// - Space Grotesk with tabular figures: numbers in rows, buttons, units (lines up like a mono, already loaded).
// - System font: body and labels; best at small sizes, follows the user's font.
// - Noto Nastaliq Urdu 400/700: every word in Urdu (headings, body, buttons). Its stacked letters need about twice the
//   font size in line height, so the Urdu scale sets taller lines. Numbers stay in the numeric faces (Western digits).
// Families are loaded by name in the root layout; a custom family sets the weight, so those styles never set
// fontWeight.
export const fontAssets = {
  'Display-ExtraBold': BigShoulders_800ExtraBold,
  'Display-Black': BigShoulders_900Black,
  'Numeric-Medium': SpaceGrotesk_500Medium,
  'Numeric-SemiBold': SpaceGrotesk_600SemiBold,
  'Numeric-Bold': SpaceGrotesk_700Bold,
  'Urdu-Regular': NotoNastaliqUrdu_400Regular,
  'Urdu-Bold': NotoNastaliqUrdu_700Bold,
} as const;

/** Which letters the words are in: Latin (English) or Nastaliq (Urdu). */
export type Script = 'latin' | 'urdu';

type FontFamily = keyof typeof fontAssets;
const font = (family: FontFamily) => family;
const numbers: TextStyle = { fontVariant: ['tabular-nums'] };
// Sign-painter headings are set in capitals; screen readers still get the sentence-case string.
const caps: TextStyle = { textTransform: 'uppercase' };

/** Named text styles in one scheme's colours. Line heights are set so big numbers never clip (Android). */
export function typeFor(c: Colors, script: Script = 'latin'): TypeScale {
  const latin = latinTypeFor(c);
  return script === 'urdu' ? { ...latin, ...urduWordsFor(c) } : latin;
}

function latinTypeFor(c: Colors) {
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
  } as const satisfies Record<string, TypeStyle>;
}

/**
 * Urdu replaces every style that sets words; the number styles (metric, metricLarge) keep their faces since digits
 * stay Western. Nastaliq has no capitals, and its bold carries headings; line height ≈ 2.2× size so the tall
 * letters and deep descenders don't clip on Android.
 */
function urduWordsFor(c: Colors) {
  const urdu = (bold: boolean, fontSize: number, color: string): TypeStyle => ({
    fontFamily: font(bold ? 'Urdu-Bold' : 'Urdu-Regular'),
    fontSize,
    lineHeight: Math.round(fontSize * 2.2),
    color,
  });
  return {
    display: urdu(true, 30, c.text),
    title: urdu(true, 26, c.text),
    heading: urdu(true, 21, c.text),
    body: urdu(false, 16, c.text),
    bodyStrong: urdu(true, 16, c.text),
    label: urdu(false, 14, c.textMuted),
    labelStrong: urdu(true, 14, c.text),
    caption: urdu(false, 12, c.textMuted),
    overline: urdu(false, 13, c.textMuted),
    button: urdu(true, 16, c.text),
    buttonLarge: urdu(true, 19, c.text),
    // Same 34pt line as `metric`, so the unit still sits on the number's baseline.
    metricUnit: { ...urdu(false, 14, c.textMuted), lineHeight: 34 },
  } as const satisfies Partial<TypeScale>;
}

/** Every named style has a size and line height (layouts compute with them). */
export type TypeStyle = TextStyle & { fontSize: number; lineHeight: number };
export type TypeScale = Record<keyof ReturnType<typeof latinTypeFor>, TypeStyle>;
export type TypeVariant = keyof TypeScale;
