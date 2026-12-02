import { useLocalSearchParams } from 'expo-router';

import { SignInScreen } from '@/features/auth/SignInScreen';

export default function SignInRoute() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return <SignInScreen mode={mode === 'signIn' ? 'signIn' : 'join'} />;
}
