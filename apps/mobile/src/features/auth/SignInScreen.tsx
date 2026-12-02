import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { LanguagePicker } from '@/features/language/LanguagePicker';
import { LegalLinks } from '@/features/legal/LegalLinks';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import { AuthSwitchLink } from './AuthSwitchLink';
import { EmailSignInForm } from './EmailSignInForm';
import { SocialSignIn } from './SocialSignIn';

export type SignInMode = 'join' | 'signIn';

/**
 * Join and Sign in share the email-code flow (the first code creates the account). Join leads with Google / Apple and
 * shows the terms; Sign in leads with the email field. Each ends with the way to the other.
 */
export function SignInScreen({ mode }: { mode: SignInMode }) {
  const styles = useStyles();
  const t = useStrings();
  const a = t.auth;
  const email = (
    <EmailSignInForm
      onCodeSent={(address) => {
        router.push({ pathname: '/verify', params: { email: address } });
      }}
    />
  );
  return (
    <SafeAreaView edges={['bottom']} style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.head}>
            <AppText variant="display" accessibilityRole="header" style={styles.center}>
              {mode === 'join' ? a.joinTitle : a.signInTitle}
            </AppText>
            <AppText style={[styles.intro, styles.center]}>
              {mode === 'join' ? a.joinIntro : a.signInIntro}
            </AppText>
          </View>
          <View style={styles.form}>
            {mode === 'join' ? (
              <>
                <SocialSignIn divider="after" />
                {email}
                <LegalLinks />
              </>
            ) : (
              <>
                {email}
                <SocialSignIn divider="before" />
              </>
            )}
          </View>
          <View style={styles.foot}>
            <AuthSwitchLink
              prompt={mode === 'join' ? a.haveAccount : a.newHere}
              label={mode === 'join' ? a.signInLink : a.joinLink}
              onPress={() => {
                router.setParams({ mode: mode === 'join' ? 'signIn' : 'join' });
              }}
            />
            <LanguagePicker />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.background },
    content: {
      flexGrow: 1,
      justifyContent: 'space-between',
      gap: spacing.xxl,
      padding: spacing.xl,
    },
    head: { gap: spacing.md, paddingTop: spacing.lg },
    center: { textAlign: 'center' },
    intro: { color: colors.textMuted },
    form: { gap: spacing.lg },
    foot: { gap: spacing.lg, alignItems: 'center' },
  }),
);
