import { Redirect, useLocalSearchParams } from 'expo-router';

import { FormScreen } from '@/components/ui/FormScreen';
import { emailSchema } from '@/features/auth/schemas';
import { VerifyCodeForm } from '@/features/auth/VerifyCodeForm';
import { useStrings } from '@/i18n';

export default function VerifyScreen() {
  const t = useStrings();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = emailSchema.safeParse(params.email);
  if (!email.success) return <Redirect href="/welcome" />;

  return (
    <FormScreen title={t.auth.verifyTitle} intro={t.auth.verifyIntro(email.data)}>
      <VerifyCodeForm email={email.data} />
    </FormScreen>
  );
}
