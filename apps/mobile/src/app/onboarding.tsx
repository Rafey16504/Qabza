import { FormScreen } from '@/components/ui/FormScreen';
import { OnboardingForm } from '@/features/auth/OnboardingForm';

export default function OnboardingScreen() {
  return (
    <FormScreen title="Welcome to Qabza" intro="Pick the name other players will see.">
      <OnboardingForm />
    </FormScreen>
  );
}
