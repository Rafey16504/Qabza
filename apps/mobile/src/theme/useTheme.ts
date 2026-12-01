import { useColorScheme } from 'react-native';

import { useLanguage } from '@/i18n/i18nContext';

import { colors, mapColors, type ColorScheme } from './colors';
import { navigationThemeFor, stackScreenOptionsFor } from './navigationTheme';
import { typeFor, type Script } from './typography';

function themeFor(scheme: ColorScheme, script: Script) {
  const c = colors[scheme];
  const type = typeFor(c, script);
  return {
    scheme,
    script,
    colors: c,
    mapColors: mapColors[scheme],
    type,
    /** Both scripts' scales, for text that keeps its own script in either language (language names, wordmark). */
    typeByScript: { latin: typeFor(c, 'latin'), urdu: typeFor(c, 'urdu') },
    navigationTheme: navigationThemeFor(scheme, c),
    stackScreenOptions: stackScreenOptionsFor(c, type),
  } as const;
}

export type Theme = ReturnType<typeof themeFor>;
type ThemeKey = `${ColorScheme}-${Script}`;

const themes: Record<ThemeKey, Theme> = {
  'dark-latin': themeFor('dark', 'latin'),
  'light-latin': themeFor('light', 'latin'),
  'dark-urdu': themeFor('dark', 'urdu'),
  'light-urdu': themeFor('light', 'urdu'),
};

/** The scheme the app draws in: the system setting; dark when the system doesn't say. */
function schemeOf(system: string | null | undefined): ColorScheme {
  return system === 'light' ? 'light' : 'dark';
}

/** The current scheme's tokens in the current language's type. Re-renders when either changes. */
export function useTheme(): Theme {
  const scheme = schemeOf(useColorScheme());
  const script: Script = useLanguage().language === 'ur' ? 'urdu' : 'latin';
  return themes[`${scheme}-${script}`];
}

/**
 * Styles that depend on the scheme (or the language's type), built once per combination:
 * `const useStyles = makeStyles(({ colors }) => StyleSheet.create({ ... }))`, then `const styles = useStyles()`.
 */
export function makeStyles<T>(factory: (theme: Theme) => T): () => T {
  const cache: Partial<Record<ThemeKey, T>> = {};
  return function useStyles() {
    const theme = useTheme();
    return (cache[`${theme.scheme}-${theme.script}`] ??= factory(theme));
  };
}
