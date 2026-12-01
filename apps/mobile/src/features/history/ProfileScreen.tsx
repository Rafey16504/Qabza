import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useAuth } from '@/features/auth/authContext';
import { InboxSegment } from '@/features/inbox/InboxSegment';
import { useInbox } from '@/features/inbox/useInbox';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { spacing } from '@/theme';

import { ActivitiesSegment } from './ActivitiesSegment';
import { ProgressSegment } from './ProgressSegment';

type ProfileSegment = 'progress' | 'activities' | 'inbox';

/** Profile tab: the player's name over three segments, Progress, Activities and Inbox, each its own list. */
export function ProfileScreen() {
  const t = useStrings();
  const { profile } = useAuth();
  const [segment, setSegment] = useState<ProfileSegment>('activities');
  // Loaded here so the Inbox segment's count shows from any segment.
  const inbox = useInbox();
  const s = t.profileSegments;

  const header = (
    <View style={styles.header}>
      {profile?.displayName ? (
        <AppText selectable variant="display" accessibilityRole="header">
          {profile.displayName}
        </AppText>
      ) : null}
      <SegmentedControl
        label={s.label}
        value={segment}
        onChange={setSegment}
        segments={[
          { value: 'progress', label: s.progress },
          { value: 'activities', label: s.activities },
          {
            value: 'inbox',
            label: s.inbox,
            badge: inbox.count,
            accessibilityLabel:
              inbox.count > 0 ? s.inboxCount(groupThousands(inbox.count)) : s.inbox,
          },
        ]}
      />
    </View>
  );

  switch (segment) {
    case 'progress':
      return <ProgressSegment header={header} />;
    case 'activities':
      return <ActivitiesSegment header={header} />;
    case 'inbox':
      return <InboxSegment header={header} inbox={inbox} />;
  }
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg },
});
