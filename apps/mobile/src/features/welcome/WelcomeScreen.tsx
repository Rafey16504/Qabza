import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Wordmark } from '@/components/ui/Wordmark';
import { AuthSwitchLink } from '@/features/auth/AuthSwitchLink';
import { LanguagePicker } from '@/features/language/LanguagePicker';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { ClaimGrid } from './ClaimGrid';

/**
 * First thing a signed-out player sees: the game in one picture and one line, one way in (Join), and the way back for
 * players who already have an account.
 */
export function WelcomeScreen() {
  const styles = useStyles();
  const t = useStrings();
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.brand}>
          <Wordmark />
        </View>
        <View style={styles.hero}>
          <ClaimGrid />
          <AppText variant="display" accessibilityRole="header" style={styles.center}>
            {t.welcome.title}
          </AppText>
          <AppText style={[styles.body, styles.center]}>{t.welcome.body}</AppText>
        </View>
        <View style={styles.actions}>
          <Button
            label={t.welcome.join}
            onPress={() => {
              router.push({ pathname: '/sign-in', params: { mode: 'join' } });
            }}
          />
          <AuthSwitchLink
            prompt={t.welcome.alreadyPlaying}
            label={t.welcome.signInLink}
            onPress={() => {
              router.push({ pathname: '/sign-in', params: { mode: 'signIn' } });
            }}
          />
          <LanguagePicker />
        </View>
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
    brand: { alignItems: 'center' },
    hero: { gap: spacing.xl },
    center: { textAlign: 'center' },
    body: { color: colors.textMuted },
    actions: { gap: spacing.lg },
  }),
);
