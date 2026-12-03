import {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
  type ConfigPlugin,
} from 'expo/config-plugins';

interface DialogColors {
  /** Button text (AppCompat's `colorAccent`). */
  accent: string;
  /** Dialog background (`colorBackgroundFloating`). */
  surface: string;
}

interface DialogThemeProps {
  light: DialogColors;
  dark: DialogColors;
}

const accentName = 'qabzaDialogAccent';
const surfaceName = 'qabzaDialogSurface';

const setColors = (
  colors: AndroidConfig.Resources.ResourceXML,
  { accent, surface }: DialogColors,
): AndroidConfig.Resources.ResourceXML =>
  AndroidConfig.Colors.assignColorValue(
    AndroidConfig.Colors.assignColorValue(colors, { name: accentName, value: accent }),
    { name: surfaceName, value: surface },
  );

/**
 * Native Alert dialogs (React Native's `Alert` uses AppCompat's AlertDialog) take their button colour from the
 * activity theme's `colorAccent`, which Expo leaves at the system teal. The colours live in values / values-night so
 * the dialog follows the light / dark system setting like the rest of the app.
 */
export const withAndroidDialogTheme: ConfigPlugin<DialogThemeProps> = (config, { light, dark }) => {
  config = withAndroidColors(config, (mod) => {
    mod.modResults = setColors(mod.modResults, light);
    return mod;
  });
  config = withAndroidColorsNight(config, (mod) => {
    mod.modResults = setColors(mod.modResults, dark);
    return mod;
  });
  return withAndroidStyles(config, (mod) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    for (const [name, value] of [
      ['colorAccent', `@color/${accentName}`],
      // AppCompat's dialog theme reads its own (unprefixed) attr; the framework one covers non-AppCompat dialogs.
      ['colorBackgroundFloating', `@color/${surfaceName}`],
      ['android:colorBackgroundFloating', `@color/${surfaceName}`],
    ] as const) {
      mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
        add: true,
        parent,
        name,
        value,
      });
    }
    return mod;
  });
};
