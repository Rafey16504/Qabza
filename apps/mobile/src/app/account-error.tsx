import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { AccountActions } from '@/features/auth/AccountActions';
import { useAuth } from '@/features/auth/authContext';
import { useStrings } from '@/i18n';
import { useOnline } from '@/lib/network';

// Reached only when there is no copy of the profile on the phone (first launch after sign-in) or the account has no
// profile: an offline launch with a copy opens the app instead (AuthProvider).
export default function AccountErrorScreen() {
  const t = useStrings();
  const online = useOnline();
  const { reloadProfile } = useAuth();
  return (
    <FormScreen
      title={online ? t.auth.accountErrorTitle : t.offline.title}
      intro={online ? t.auth.accountErrorIntro : t.auth.accountErrorOfflineIntro}
    >
      <Button label={t.common.tryAgain} onPress={reloadProfile} />
      <AccountActions />
    </FormScreen>
  );
}
