import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme';

import { fetchFriends } from './friendsApi';
import { useRemote } from '@/lib/useRemote';

const loadIncoming = async () =>
  (await fetchFriends(supabase)).filter((friend) => friend.state === 'incoming').length;

const logLoadFailed = (error: unknown) => {
  logCode('Friend requests fetch failed', error);
};

/** Progress → Leaderboards and Friends (with the number of requests waiting). */
export function SocialLinks() {
  const t = useStrings();
  const s = t.social;
  const { data: incoming } = useRemote(loadIncoming, logLoadFailed);

  return (
    <View style={styles.links}>
      <Button
        label={s.leaderboardsButton}
        variant="secondary"
        onPress={() => {
          router.push('/profile/leaderboards');
        }}
      />
      <Button
        label={incoming ? s.friendsButtonWithRequests(groupThousands(incoming)) : s.friendsButton}
        variant="secondary"
        onPress={() => {
          router.push('/profile/friends');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  links: { gap: spacing.md },
});
