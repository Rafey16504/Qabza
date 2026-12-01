import { router, useLocalSearchParams } from 'expo-router';

import { FormScreen } from '@/components/ui/FormScreen';
import { EmailSignInForm } from '@/features/auth/EmailSignInForm';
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
      {/* Step 27: the Google and Apple buttons go here, above the email form. */}
      <EmailSignInForm
        onCodeSent={(email) => {
          router.push({ pathname: '/verify', params: { email } });
        }}
      />
      <LegalLinks />
    </FormScreen>
  );
}
