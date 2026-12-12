import { formatFriendCode, normalizeFriendCode } from '@qabza/shared';
import * as Linking from 'expo-linking';
import { RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormError } from '@/components/ui/FormError';
import { LoadProblem } from '@/components/ui/LoadProblem';
import { useStrings } from '@/i18n';
import { logCode } from '@/lib/logCode';
import { useTabBarInset } from '@/features/navigation/useTabBarInset';
import { makeStyles, spacing, useTheme } from '@/theme';

import { AddFriendForm } from './AddFriendForm';
import type { Friend, FriendState } from './friendsApi';
import { FriendRow } from './FriendRow';
import { useAvatarUrls } from './useAvatarUrls';
import { useFriends } from './useFriends';

/** Social → Friends: your code to share, add by code, requests both ways and your friends. */
export function FriendsScreen({ inviteCode }: { inviteCode: string | undefined }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const tabBarInset = useTabBarInset();
  const t = useStrings();
  const s = t.social;
  const state = useFriends();
  const friends = state.friends ?? [];
  const urls = useAvatarUrls(friends.map((friend) => friend.avatarPath));

  const share = () => {
    if (!state.code) return;
    const shown = formatFriendCode(state.code);
    const link = Linking.createURL('/social/friends', { queryParams: { code: state.code } });
    Share.share({ message: s.shareMessage(shown, link) }).catch((error: unknown) => {
      logCode('Share invite failed', error);
    });
  };

  const sections: { state: FriendState; title: string }[] = [
    { state: 'incoming', title: s.requests },
    { state: 'outgoing', title: s.sentRequests },
    { state: 'friend', title: s.friendsList },
  ];
  const rowsFor = (wanted: FriendState): Friend[] => friends.filter((f) => f.state === wanted);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.xl }]}
      refreshControl={
        <RefreshControl
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surfaceRaised}
          refreshing={false}
          onRefresh={state.refresh}
        />
      }
    >
      <LoadProblem failed={state.loadFailed} message={s.codeFailed} onRetry={state.refresh} />
      <Card style={styles.codeCard}>
        <AppText variant="overline">{s.yourCode}</AppText>
        <AppText variant="metric" selectable style={styles.code}>
          {state.code ? formatFriendCode(state.code) : ''}
        </AppText>
        <AppText variant="caption">{s.codeHint}</AppText>
        <Button label={s.shareInvite} onPress={share} disabled={!state.code} />
      </Card>
      <AddFriendForm
        // A new invite link can arrive while this screen is already open: start the form over with its code.
        key={inviteCode ?? ''}
        initialCode={inviteCode ? normalizeFriendCode(inviteCode) : ''}
        onAdd={state.add}
      />
      <FormError message={state.actionFailed ? s.actionFailed : null} />
      {state.friends !== null && friends.length === 0 ? (
        <AppText variant="label">{s.noFriends}</AppText>
      ) : null}
      {sections.map((section) => {
        const rows = rowsFor(section.state);
        if (rows.length === 0) return null;
        return (
          <View key={section.state} style={styles.section}>
            <AppText variant="overline" accessibilityRole="header">
              {section.title}
            </AppText>
            <Card style={styles.list}>
              {rows.map((friend) => (
                <FriendRow
                  key={friend.playerId}
                  friend={friend}
                  uri={friend.avatarPath ? urls[friend.avatarPath] : undefined}
                  onAccept={state.accept}
                  onRemove={state.remove}
                />
              ))}
            </Card>
          </View>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.background },
    content: { gap: spacing.xl, padding: spacing.lg, paddingBottom: spacing.xxl },
    codeCard: { gap: spacing.sm },
    code: { textTransform: 'none' },
    section: { gap: spacing.sm },
    list: { gap: 0 },
  }),
);
