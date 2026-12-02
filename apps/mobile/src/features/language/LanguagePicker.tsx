import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { languageNames, offeredLanguages, useLanguage, useStrings, type Language } from '@/i18n';
import { makeStyles, radius, spacing, touch } from '@/theme';

/**
 * English / اردو as a radio group. Each name is in its own script and face, so a player who can't read the current
 * language still finds theirs. Picking the other language saves it and reloads the app to mirror the layout.
 * Shows nothing while only one language is offered (Urdu is paused, step 26b-1).
 */
export function LanguagePicker() {
  const styles = useStyles();
  const t = useStrings();
  const { language, setLanguage } = useLanguage();
  const [switching, setSwitching] = useState(false);

  const pick = (next: Language) => {
    if (next === language || switching) return;
    void Haptics.selectionAsync();
    setSwitching(true);
    void setLanguage(next).finally(() => {
      setSwitching(false);
    });
  };

  if (offeredLanguages.length < 2) return null;
  return (
    <View style={styles.group}>
      <AppText variant="overline">{t.language.label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.language.label} style={styles.row}>
        {offeredLanguages.map((option) => {
          const selected = option === language;
          return (
            <PressableScale
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={languageNames[option]}
              accessibilityHint={t.language.hint}
              accessibilityLanguage={option}
              accessibilityState={{ checked: selected, disabled: switching }}
              disabled={switching && !selected}
              onPress={() => {
                pick(option);
              }}
              layoutStyle={styles.flex}
              style={[styles.option, selected && styles.selected]}
            >
              <AppText style={[styles[option], selected && styles.selectedText]}>
                {languageNames[option]}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, typeByScript }) =>
  StyleSheet.create({
    group: { gap: spacing.sm },
    row: { flexDirection: 'row', gap: spacing.sm },
    flex: { flex: 1 },
    option: {
      minHeight: touch.regular,
      borderRadius: radius.full,
      borderCurve: 'continuous',
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    // Marigold: a choice (DESIGN.md §1); the darker edge keeps 3:1 on white.
    selected: { backgroundColor: colors.secondary, borderColor: colors.secondaryText },
    selectedText: { color: colors.onSecondary },
    en: { ...typeByScript.latin.button, textAlign: 'center' },
    ur: { ...typeByScript.urdu.button, textAlign: 'center' },
  }),
);
