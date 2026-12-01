import { StyleSheet, View } from 'react-native';

import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';

/**
 * The QABZA lockup: Latin wordmark with the Urdu word beside it, the same in both languages (each word in its own
 * script's face). Read as one name by screen readers.
 */
export function Wordmark() {
  const styles = useStyles();
  const t = useStrings();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={t.appName} style={styles.row}>
      <AppText style={styles.latin}>{'QABZA'}</AppText>
      <AppText style={styles.urdu}>{'قبضہ'}</AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors, typeByScript }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
    latin: { ...typeByScript.latin.display, color: colors.accent, letterSpacing: 2 },
    urdu: { ...typeByScript.urdu.title, color: colors.textMuted },
  }),
);
