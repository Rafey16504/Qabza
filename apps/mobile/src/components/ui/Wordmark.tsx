import { StyleSheet, View } from 'react-native';

import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';

/** The QABZA lockup: Latin wordmark with the Urdu word beside it. Read as one name by screen readers. */
export function Wordmark() {
  const styles = useStyles();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Qabza" style={styles.row}>
      <AppText variant="display" style={styles.latin}>
        QABZA
      </AppText>
      <AppText variant="title" style={styles.urdu}>
        قبضہ
      </AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
    latin: { color: colors.accent, letterSpacing: 2 },
    // The display font has no Urdu glyphs; the system font draws them.
    urdu: { fontFamily: undefined, fontWeight: '600', color: colors.textMuted },
  }),
);
