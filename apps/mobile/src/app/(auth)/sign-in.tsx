import { router, useLocalSearchParams } from 'expo-router';

import { FormScreen } from '@/components/ui/FormScreen';
import { EmailSignInForm } from '@/features/auth/EmailSignInForm';
import { SocialSignIn } from '@/features/auth/SocialSignIn';
import { LegalLinks } from '@/features/legal/LegalLinks';
import { useStrings } from '@/i18n';

export default function SignInScreen() {
  const t = useStrings();
  // Join and Sign in share the email-code flow (the first code creates the account); only the heading differs.
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return (
    <FormScreen
      title={mode === 'signIn' ? t.auth.signInTitle : t.auth.joinTitle}
      intro={t.auth.intro}
    >
      <SocialSignIn />
      <EmailSignInForm
        onCodeSent={(email) => {
          router.push({ pathname: '/verify', params: { email } });
        }}
      />
      <LegalLinks />
    </FormScreen>
  );
}
