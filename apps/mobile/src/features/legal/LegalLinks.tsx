import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, touch } from '@/theme';

import type { LegalDoc } from './legalDocs';

/** "By continuing you agree…" with the terms and privacy policy as two separate, labelled links. */
export function LegalLinks() {
  const styles = useStyles();
  const t = useStrings();
  const open = (doc: LegalDoc) => {
    router.push({ pathname: '/legal/[doc]', params: { doc } });
  };
  return (
    <View style={styles.wrap}>
      <AppText variant="caption">{t.auth.legalNotice}</AppText>
      <View style={styles.row}>
        <Link
          label={t.auth.termsLink}
          onPress={() => {
            open('terms');
          }}
        />
        <Link
          label={t.auth.privacyLink}
          onPress={() => {
            open('privacy');
          }}
        />
      </View>
    </View>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.link}
    >
      <AppText variant="labelStrong" style={styles.linkText}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    wrap: { gap: spacing.xs },
    row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg },
    link: { minHeight: touch.min, justifyContent: 'center' },
    // Underlined as well as coloured, so it reads as a link without colour.
    linkText: { color: colors.accent, textDecorationLine: 'underline' },
  }),
);
