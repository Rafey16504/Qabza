import { useLocalSearchParams } from 'expo-router';

import { FriendsScreen } from '@/features/social/FriendsScreen';

/** Also the target of invite links: qabza://profile/friends?code=ABCDEFGH (the code is filled in, not sent). */
export default function FriendsRoute() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  return <FriendsScreen inviteCode={code} />;
}
