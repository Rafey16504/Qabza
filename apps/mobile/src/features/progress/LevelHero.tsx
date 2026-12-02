import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { FormError } from '@/components/ui/FormError';
import { useAuth } from '@/features/auth/authContext';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { groupThousands } from '@/lib/formatNumber';
import { makeStyles, radius, spacing } from '@/theme';

import { ProfileAvatar } from './ProfileAvatar';
import { levelFraction, type Rival } from './progressApi';
import type { ProgressState } from './useProgress';

/**
 * The top of Me → Progress: the player's picture and name, the level as the screen's one big number, the land held
 * and rivals beside it, and the XP bar. Magenta, because it's all theirs (DESIGN.md §1). Numbers come from the server.
 */
export function LevelHero({ state, rivals }: { state: ProgressState; rivals: Rival[] }) {
  const styles = useStyles();
  const t = useStrings();
  const p = t.progress;
  const { profile } = useAuth();
  const { progress } = state;
  const fraction = progress ? levelFraction(progress) : 0;
  const tookFrom = rivals.filter((rival) => rival.direction === 'tookFrom').length;

  return (
    <View style={styles.band}>
      <View style={styles.identity}>
        <ProfileAvatar
          uri={state.avatarUri}
          displayName={profile?.displayName ?? null}
          busy={state.avatarBusy}
          onChoose={state.chooseAvatar}
          onRemove={state.deleteAvatar}
        />
        {profile?.displayName ? (
          <AppText selectable variant="title" accessibilityRole="header" style={styles.name}>
            {profile.displayName}
          </AppText>
        ) : null}
      </View>
      <FormError message={state.avatarError ? p.avatar[state.avatarError] : null} />
      <View style={styles.main}>
        <View
          accessible
          accessibilityLabel={
            progress ? p.levelValue(groupThousands(progress.level)) : t.common.loadingValue
          }
        >
          <AppText variant="display" style={styles.ink}>
            {p.level}
          </AppText>
          <AppText variant="metricLarge" style={styles.ink}>
            {progress ? groupThousands(progress.level) : '–'}
          </AppText>
        </View>
        <View style={styles.facts}>
          <View accessible style={styles.fact}>
            <AppText variant="overline" style={styles.ink}>
              {p.territory}
            </AppText>
            <AppText variant="metric" style={styles.ink}>
              {progress ? formatArea(progress.areaHeldM2, t.units) : '–'}
            </AppText>
            {progress ? (
              <AppText variant="label" style={styles.ink}>
                {p.best(formatArea(progress.bestAreaHeldM2, t.units))}
              </AppText>
            ) : null}
          </View>
          <View accessible style={styles.fact}>
            <AppText variant="overline" style={styles.ink}>
              {p.rivals}
            </AppText>
            <AppText variant="metric" style={styles.ink}>
              {groupThousands(rivals.length)}
            </AppText>
            <AppText variant="label" style={styles.ink}>
              {p.beating(groupThousands(tookFrom))}
            </AppText>
          </View>
        </View>
      </View>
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
          <AppText variant="labelStrong" style={styles.ink}>
            {p.xpOf(groupThousands(progress.xp), groupThousands(progress.nextLevelXp))}
          </AppText>
          <AppText variant="label" style={styles.ink}>
            {progress.streakBonusPct > 0
              ? p.streak(
                  groupThousands(progress.streakDays),
                  groupThousands(progress.streakBonusPct),
                )
              : p.xpToNext(
                  groupThousands(progress.nextLevelXp - progress.xp),
                  groupThousands(progress.level + 1),
                )}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

// Below this the facts wrap under the level number (large text).
const factsMinWidthPt = 160;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    band: {
      gap: spacing.lg,
      padding: spacing.xl,
      backgroundColor: colors.accent,
      borderBottomStartRadius: radius.xl + spacing.xs,
      borderBottomEndRadius: radius.xl + spacing.xs,
      borderCurve: 'continuous',
    },
    identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    name: { flexShrink: 1, color: colors.onAccent },
    ink: { color: colors.onAccent },
    main: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: spacing.xl },
    facts: { flex: 1, minWidth: factsMinWidthPt, gap: spacing.md },
    fact: { gap: spacing.xxs },
    track: {
      height: spacing.lg,
      borderRadius: radius.full,
      borderWidth: 1.5,
      borderColor: colors.onAccent,
      overflow: 'hidden',
    },
    fill: { height: '100%', backgroundColor: colors.onAccent },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      columnGap: spacing.md,
    },
  }),
);
