import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TextLink } from '@/components/ui/TextLink';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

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
        <TextLink
          label={t.auth.termsLink}
          onPress={() => {
            open('terms');
          }}
        />
        <TextLink
          label={t.auth.privacyLink}
          onPress={() => {
            open('privacy');
          }}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    wrap: { gap: spacing.xs },
    row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg },
  }),
);
