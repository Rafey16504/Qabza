import { useFocusEffect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { FormError } from '@/components/ui/FormError';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useAuth } from '@/features/auth/authContext';
import { InboxSegment } from '@/features/inbox/InboxSegment';
import { useInbox } from '@/features/inbox/useInbox';
import { ProfileAvatar } from '@/features/progress/ProfileAvatar';
import { ProgressSegment } from '@/features/progress/ProgressSegment';
import { useProgress } from '@/features/progress/useProgress';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { spacing } from '@/theme';

import { ActivitiesSegment } from './ActivitiesSegment';

type ProfileSegment = 'progress' | 'activities' | 'inbox';

/** Profile tab: the player's picture and name over three segments, Progress, Activities and Inbox, each its own list. */
export function ProfileScreen() {
  const t = useStrings();
  const { profile } = useAuth();
  const [segment, setSegment] = useState<ProfileSegment>('activities');
  // Loaded here so the Inbox segment's count shows from any segment.
  const inbox = useInbox();
  // Loaded here too: the picture in the header comes with it.
  const progress = useProgress();
  useFocusEffect(progress.refresh);
  const s = t.profileSegments;

  const header = (
    <View style={styles.header}>
      <View style={styles.identity}>
        <ProfileAvatar
          uri={progress.avatarUri}
          displayName={profile?.displayName ?? null}
          busy={progress.avatarBusy}
          onChoose={progress.chooseAvatar}
          onRemove={progress.deleteAvatar}
        />
        {profile?.displayName ? (
          <AppText selectable variant="display" accessibilityRole="header" style={styles.name}>
            {profile.displayName}
          </AppText>
        ) : null}
      </View>
      <FormError message={progress.avatarError ? t.progress.avatar[progress.avatarError] : null} />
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
      return <ProgressSegment header={header} state={progress} />;
    case 'activities':
      return <ActivitiesSegment header={header} />;
    case 'inbox':
      return <InboxSegment header={header} inbox={inbox} />;
  }
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  name: { flexShrink: 1 },
});
