import { useFocusEffect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TopBar } from '@/components/ui/TopBar';
import { AccountHeaderButton } from '@/features/auth/AccountHeaderButton';
import { InboxSegment } from '@/features/inbox/InboxSegment';
import { useInbox } from '@/features/inbox/useInbox';
import { ProgressSegment } from '@/features/progress/ProgressSegment';
import { useProgress } from '@/features/progress/useProgress';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles } from '@/theme';

import { ActivitiesSegment } from './ActivitiesSegment';

type ProfileSegment = 'progress' | 'activities' | 'inbox';

/** Me tab: a top bar switching Progress, Activities and Inbox (each its own list), with the account button. */
export function ProfileScreen() {
  const styles = useStyles();
  const t = useStrings();
  const [segment, setSegment] = useState<ProfileSegment>('progress');
  // Loaded here so the Inbox segment's count shows from any segment.
  const inbox = useInbox();
  const progress = useProgress();
  useFocusEffect(progress.refresh);
  const s = t.profileSegments;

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
              value: 'progress',
              label: s.progress,
              icon: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
            },
            {
              value: 'activities',
              label: s.activities,
              icon: { ios: 'figure.walk', android: 'directions_walk' },
            },
            {
              value: 'inbox',
              label: s.inbox,
              icon: { ios: 'tray', android: 'inbox' },
              badge: inbox.count,
              accessibilityLabel:
                inbox.count > 0 ? s.inboxCount(groupThousands(inbox.count)) : s.inbox,
            },
          ]}
        />
        <AccountHeaderButton />
      </TopBar>
      {segment === 'progress' ? (
        <ProgressSegment state={progress} />
      ) : segment === 'activities' ? (
        <ActivitiesSegment />
      ) : (
        <InboxSegment inbox={inbox} />
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background } }),
);
