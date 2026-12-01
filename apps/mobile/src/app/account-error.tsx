import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { AccountActions } from '@/features/auth/AccountActions';
import { useAuth } from '@/features/auth/authContext';
import { useStrings } from '@/i18n';

export default function AccountErrorScreen() {
  const t = useStrings();
  const { reloadProfile } = useAuth();
  return (
    <FormScreen title={t.auth.accountErrorTitle} intro={t.auth.accountErrorIntro}>
      <Button label={t.common.tryAgain} onPress={reloadProfile} />
      <AccountActions />
    </FormScreen>
  );
}
