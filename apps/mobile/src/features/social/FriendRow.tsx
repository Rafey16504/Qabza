import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useStrings } from '@/i18n';
import { makeStyles, spacing } from '@/theme';

import type { Friend } from './friendsApi';
import { PlayerAvatar } from './PlayerAvatar';

interface FriendRowProps {
  friend: Friend;
  uri: string | undefined;
  onAccept: (friend: Friend) => Promise<void>;
  onRemove: (friend: Friend) => Promise<void>;
}

/** A friend (Remove, confirmed), a request to us (Accept / Decline) or one we sent (Cancel). */
export function FriendRow({ friend, uri, onAccept, onRemove }: FriendRowProps) {
  const styles = useStyles();
  const t = useStrings();
  const s = t.social;
  const [busy, setBusy] = useState(false);
  const name = friend.displayName;

  const run = (action: (friend: Friend) => Promise<void>) => {
    setBusy(true);
    // The list reloads after every action; a failure is shown once, by the screen.
    void action(friend).finally(() => {
      setBusy(false);
    });
  };

  const confirmRemove = () => {
    Alert.alert(s.removeTitle, s.removeBody(name), [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: s.remove,
        style: 'destructive',
        onPress: () => {
          run(onRemove);
        },
      },
    ]);
  };

  return (
    <View style={styles.row}>
      <View style={styles.who}>
        <PlayerAvatar uri={uri} displayName={name} />
        <AppText variant="bodyStrong" numberOfLines={2} style={styles.name}>
          {name}
        </AppText>
      </View>
      <View style={styles.actions}>
        {friend.state === 'incoming' ? (
          <>
            <Button
              label={s.accept}
              accessibilityLabel={s.acceptFor(name)}
              busy={busy}
              onPress={() => {
                run(onAccept);
              }}
            />
            <Button
              label={s.decline}
              accessibilityLabel={s.declineFor(name)}
              variant="secondary"
              disabled={busy}
              onPress={() => {
                run(onRemove);
              }}
            />
          </>
        ) : null}
        {friend.state === 'outgoing' ? (
          <Button
            label={s.cancelRequest}
            accessibilityLabel={s.cancelFor(name)}
            variant="secondary"
            busy={busy}
            onPress={() => {
              run(onRemove);
            }}
          />
        ) : null}
        {friend.state === 'friend' ? (
          <Button
            label={s.remove}
            accessibilityLabel={s.removeFor(name)}
            variant="secondary"
            busy={busy}
            onPress={confirmRemove}
          />
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
    },
    who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexShrink: 1 },
    name: { flexShrink: 1 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  }),
);
