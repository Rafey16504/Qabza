import { DarkTheme, DefaultTheme, type Theme } from 'expo-router';

import type { ColorScheme, Colors } from './colors';
import type { TypeScale } from './typography';

/** Headers, tab bar and screen backgrounds drawn by the navigator, in one scheme's palette. */
export function navigationThemeFor(scheme: ColorScheme, c: Colors): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      primary: c.accent,
      background: c.background,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.danger,
    },
  };
}

/** Stack header look, spread into every Stack's screenOptions: flat header, display-font title, no hairline. */
export function stackScreenOptionsFor(c: Colors, type: TypeScale) {
  return {
    headerStyle: { backgroundColor: c.background },
    headerTintColor: c.text,
    headerTitleStyle: { fontFamily: type.heading.fontFamily },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: c.background },
  } as const;
}
