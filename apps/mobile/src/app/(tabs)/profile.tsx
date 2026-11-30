import { FormScreen } from '@/components/ui/FormScreen';
import { AccountActions } from '@/features/auth/AccountActions';
import { useAuth } from '@/features/auth/authContext';

export default function ProfileScreen() {
  const { profile } = useAuth();
  return (
    <FormScreen title={profile?.displayName ?? 'Profile'} intro="Your stats arrive in step 13.">
      <AccountActions />
    </FormScreen>
  );
}
