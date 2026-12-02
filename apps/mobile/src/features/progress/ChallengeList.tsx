import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { challengeIds, type ChallengeId, type Progress } from './progressApi';

interface ChallengeListProps {
  progress: Progress | null;
  onChooseAvatar: () => void;
  avatarBusy: boolean;
}

/** One-off onboarding tasks, each with the action that completes it. Done ones stay listed with a tick. */
export function ChallengeList({ progress, onChooseAvatar, avatarBusy }: ChallengeListProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const p = t.progress;
  const router = useRouter();

  const actions: Record<ChallengeId, () => void> = {
    firstLoop: () => {
      router.navigate('/record');
    },
    privacyZone: () => {
      router.push('/profile/privacy-zone');
    },
    profilePicture: onChooseAvatar,
    plannedRoute: () => {
      router.push('/routes');
    },
  };

  if (!progress) return null;

  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {p.challenges}
      </AppText>
      {challengeIds.map((id) => {
        const done = progress.challenges[id];
        return (
          <Card key={id} style={styles.row}>
            <View
              style={styles.text}
              accessible
              accessibilityLabel={p.challengeRow(p.challengeTitles[id], done ? p.done : p.toDo)}
            >
              <View style={styles.titleRow}>
                <Icon
                  name={
                    done
                      ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                      : { ios: 'circle', android: 'radio_button_unchecked' }
                  }
                  size={22}
                  tintColor={done ? colors.success : colors.textMuted}
                />
                <AppText variant="bodyStrong" style={styles.title}>
                  {p.challengeTitles[id]}
                </AppText>
              </View>
              {done ? null : <AppText variant="label">{p.challengeHints[id]}</AppText>}
            </View>
            {done ? null : (
              <Button
                label={p.challengeActions[id]}
                variant="secondary"
                busy={id === 'profilePicture' && avatarBusy}
                onPress={actions[id]}
              />
            )}
          </Card>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    section: { gap: spacing.md },
    row: { gap: spacing.md },
    text: { gap: spacing.xs },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    title: { flexShrink: 1 },
  }),
);
