import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Wordmark } from '@/components/ui/Wordmark';
import { LanguagePicker } from '@/features/language/LanguagePicker';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { ClaimGrid } from './ClaimGrid';

/** First thing a signed-out player sees: what Qabza is, Join or Sign in, and the language. */
export function WelcomeScreen() {
  const styles = useStyles();
  const t = useStrings();
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Wordmark />
        <View style={styles.hero}>
          <ClaimGrid />
          <AppText variant="display" accessibilityRole="header">
            {t.welcome.title}
          </AppText>
          <AppText style={styles.body}>{t.welcome.body}</AppText>
        </View>
        <View style={styles.actions}>
          <Button
            label={t.welcome.join}
            onPress={() => {
              router.push({ pathname: '/sign-in', params: { mode: 'join' } });
            }}
          />
          <Button
            label={t.welcome.signIn}
            variant="secondary"
            onPress={() => {
              router.push({ pathname: '/sign-in', params: { mode: 'signIn' } });
            }}
          />
        </View>
        <LanguagePicker />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: {
      flexGrow: 1,
      justifyContent: 'space-between',
      gap: spacing.xxl,
      padding: spacing.xl,
    },
    hero: { gap: spacing.lg },
    body: { color: colors.textMuted },
    actions: { gap: spacing.md },
  }),
);
