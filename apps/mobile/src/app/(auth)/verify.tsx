import { Redirect, useLocalSearchParams } from 'expo-router';

import { FormScreen } from '@/components/ui/FormScreen';
import { emailSchema } from '@/features/auth/schemas';
import { VerifyCodeForm } from '@/features/auth/VerifyCodeForm';

export default function VerifyScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = emailSchema.safeParse(params.email);
  if (!email.success) return <Redirect href="/sign-in" />;

  return (
    <FormScreen title="Check your email" intro={`Enter the 6-digit code we sent to ${email.data}.`}>
      <VerifyCodeForm email={email.data} />
    </FormScreen>
  );
}
