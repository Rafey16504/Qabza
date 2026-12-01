import { Stack } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { BulletList } from '@/components/ui/BulletList';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import type { LegalDoc } from './legalDocs';

/** Terms or privacy policy. Placeholder pages until release: the notice on top says so (no pretend legal text). */
export function LegalScreen({ doc }: { doc: LegalDoc }) {
  const styles = useStyles();
  const { stackScreenOptions } = useTheme();
  const t = useStrings();
  const page = t.legal[doc];
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ ...stackScreenOptions, headerShown: true, title: page.title }} />
      <Card style={styles.notice}>
        <AppText variant="label">{t.legal.placeholder}</AppText>
      </Card>
      <BulletList items={page.points} />
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.xl, padding: spacing.xl },
    // A warning edge on the start side (right in Urdu), with words saying why: never colour alone.
    notice: { borderStartWidth: 4, borderStartColor: colors.warning },
  }),
);
