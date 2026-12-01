import { useColorScheme } from 'react-native';

import { colors, mapColors, type ColorScheme } from './colors';
import { navigationThemeFor, stackScreenOptionsFor } from './navigationTheme';
import { typeFor } from './typography';

function themeFor(scheme: ColorScheme) {
  const c = colors[scheme];
  const type = typeFor(c);
  return {
    scheme,
    colors: c,
    mapColors: mapColors[scheme],
    type,
    navigationTheme: navigationThemeFor(scheme, c),
    stackScreenOptions: stackScreenOptionsFor(c, type),
  } as const;
}

export type Theme = ReturnType<typeof themeFor>;

const themes: Record<ColorScheme, Theme> = { dark: themeFor('dark'), light: themeFor('light') };

/** The scheme the app draws in: the system setting; dark when the system doesn't say. */
function schemeOf(system: string | null | undefined): ColorScheme {
  return system === 'light' ? 'light' : 'dark';
}

/** The current scheme's tokens. Re-renders when the system switches between light and dark. */
export function useTheme(): Theme {
  return themes[schemeOf(useColorScheme())];
}

/**
 * Styles that depend on the scheme, built once per scheme:
 * `const useStyles = makeStyles(({ colors }) => StyleSheet.create({ ... }))`, then `const styles = useStyles()`.
 */
export function makeStyles<T>(factory: (theme: Theme) => T): () => T {
  const cache: Partial<Record<ColorScheme, T>> = {};
  return function useStyles() {
    const theme = useTheme();
    return (cache[theme.scheme] ??= factory(theme));
  };
}
