import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles, radius, spacing } from '@/theme';

import { levelFraction, type Progress } from './progressApi';

/** Level, the XP bar to the next one and the running streak. All numbers come from the server. */
export function LevelCard({ progress }: { progress: Progress | null }) {
  const styles = useStyles();
  const t = useStrings();
  const p = t.progress;
  const fraction = progress ? levelFraction(progress) : 0;
  const nextLevel = progress ? groupThousands(progress.level + 1) : '';

  return (
    <Card style={styles.card}>
      <AppText variant="overline">{p.level}</AppText>
      <AppText
        variant="metricLarge"
        selectable
        accessibilityLabel={
          progress ? p.levelValue(groupThousands(progress.level)) : t.common.loadingValue
        }
      >
        {progress ? groupThousands(progress.level) : '–'}
      </AppText>
      <View
        style={styles.track}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={p.xpBarLabel}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      >
        <View style={[styles.fill, { width: `${String(fraction * 100)}%` }]} />
      </View>
      {progress ? (
        <View style={styles.row}>
          <AppText variant="labelStrong">
            {p.xpOf(groupThousands(progress.xp), groupThousands(progress.nextLevelXp))}
          </AppText>
          <AppText variant="label">
            {p.xpToNext(groupThousands(progress.nextLevelXp - progress.xp), nextLevel)}
          </AppText>
        </View>
      ) : null}
      <AppText variant="caption">
        {progress && progress.streakBonusPct > 0
          ? p.streak(groupThousands(progress.streakDays), groupThousands(progress.streakBonusPct))
          : p.noStreak}
      </AppText>
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: { gap: spacing.sm },
    track: {
      height: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderStrong,
      overflow: 'hidden',
    },
    fill: { height: '100%', backgroundColor: colors.accent, borderRadius: radius.full },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      columnGap: spacing.md,
    },
  }),
);
