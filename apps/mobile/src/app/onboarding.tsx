import { FormScreen } from '@/components/ui/FormScreen';
import { OnboardingForm } from '@/features/auth/OnboardingForm';
import { useStrings } from '@/i18n';

export default function OnboardingScreen() {
  const t = useStrings();
  return (
    <FormScreen title={t.auth.onboardingTitle} intro={t.auth.onboardingIntro}>
      <OnboardingForm />
    </FormScreen>
  );
}
