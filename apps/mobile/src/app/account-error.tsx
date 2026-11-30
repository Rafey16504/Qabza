import { Button } from '@/components/ui/Button';
import { FormScreen } from '@/components/ui/FormScreen';
import { AccountActions } from '@/features/auth/AccountActions';
import { useAuth } from '@/features/auth/authContext';

export default function AccountErrorScreen() {
  const { reloadProfile } = useAuth();
  return (
    <FormScreen
      title="Couldn't load your account"
      intro="Check your connection and try again. If it keeps failing, sign out and back in."
    >
      <Button label="Try again" onPress={reloadProfile} />
      <AccountActions />
    </FormScreen>
  );
}
