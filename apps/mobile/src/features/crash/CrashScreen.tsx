import { reloadAppAsync } from 'expo';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { makeStyles, spacing } from '@/theme';

/** After a crash: what happened, that a recording is safe, and Restart (reloads the JS; the recording resumes). */
export function CrashScreen() {
  const styles = useStyles();
  const t = useStrings();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View
      style={[styles.screen, { paddingTop: top + spacing.xxl, paddingBottom: bottom + spacing.xl }]}
    >
      <View style={styles.text}>
        <AppText variant="title" accessibilityRole="header">
          {t.crash.title}
        </AppText>
        <AppText>{t.crash.body}</AppText>
      </View>
      <Button
        label={t.crash.restart}
        size="large"
        onPress={() => {
          reloadAppAsync('crash screen').catch((error: unknown) => {
            logCode('Restart after a crash failed', error);
          });
        }}
      />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      justifyContent: 'space-between',
      paddingHorizontal: spacing.xl,
      backgroundColor: colors.background,
    },
    text: { gap: spacing.md },
  }),
);
