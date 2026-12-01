import { DarkTheme, type Theme } from 'expo-router';

import { colors } from './colors';
import { type } from './typography';

/** Headers, tab bar and screen backgrounds drawn by the navigator, in QABZA's palette. */
export const navigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    primary: colors.accent,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

/** Stack header look, spread into every Stack's screenOptions: ink header, display-font title, no hairline. */
export const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: type.heading.fontFamily },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
} as const;
