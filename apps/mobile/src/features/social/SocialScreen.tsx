import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TopBar } from '@/components/ui/TopBar';
import { useStrings } from '@/i18n';
import { makeStyles } from '@/theme';

import { FeedSegment } from './FeedSegment';
import { FriendsScreen } from './FriendsScreen';
import { LeaderboardScreen } from './LeaderboardScreen';

type SocialSegment = 'feed' | 'boards' | 'friends';

/** Social tab: the feed, the leaderboards and friends, switched from the top bar. */
export function SocialScreen() {
  const styles = useStyles();
  const t = useStrings();
  const s = t.socialSegments;
  const [segment, setSegment] = useState<SocialSegment>('feed');
  return (
    <View style={styles.screen}>
      <TopBar>
        <SegmentedControl
          variant="bar"
          label={s.label}
          value={segment}
          onChange={setSegment}
          segments={[
            {
              value: 'feed',
              label: s.feed,
              icon: { ios: 'list.bullet', android: 'view_agenda' },
            },
            {
              value: 'boards',
              label: s.boards,
              icon: { ios: 'trophy', android: 'trophy' },
            },
            {
              value: 'friends',
              label: s.friends,
              icon: { ios: 'person.2', android: 'group' },
            },
          ]}
        />
      </TopBar>
      {segment === 'feed' ? <FeedSegment /> : null}
      {segment === 'boards' ? <LeaderboardScreen /> : null}
      {segment === 'friends' ? <FriendsScreen inviteCode={undefined} /> : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background } }),
);
