import { router } from 'expo-router';

import { FormScreen } from '@/components/ui/FormScreen';
import { Wordmark } from '@/components/ui/Wordmark';
import { EmailSignInForm } from '@/features/auth/EmailSignInForm';

export default function SignInScreen() {
  return (
    <FormScreen
      header={<Wordmark />}
      title="Claim your city"
      intro="Sign in or create an account with your email."
    >
      <EmailSignInForm
        onCodeSent={(email) => {
          router.push({ pathname: '/verify', params: { email } });
        }}
      />
    </FormScreen>
  );
}
