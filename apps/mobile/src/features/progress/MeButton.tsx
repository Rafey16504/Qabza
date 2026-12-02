import { router } from 'expo-router';

import { PressableScale } from '@/components/ui/PressableScale';
import { useAuth } from '@/features/auth/authContext';
import { PlayerAvatar } from '@/features/social/PlayerAvatar';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { useMyAvatarUrl } from './useMyAvatarUrl';

/** The player's picture at the start of the Capture top bar: opens Me. */
export function MeButton() {
  const t = useStrings();
  const { profile } = useAuth();
  const uri = useMyAvatarUrl();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t.tabs.me}
      hitSlop={spacing.xs}
      onPress={() => {
        router.navigate('/profile');
      }}
    >
      <PlayerAvatar uri={uri} displayName={profile?.displayName ?? ''} highlighted />
    </PressableScale>
  );
}
