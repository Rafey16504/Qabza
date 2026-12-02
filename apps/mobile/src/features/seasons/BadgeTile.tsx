import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { useStrings } from '@/i18n';
import { groupThousands } from '@/lib/formatNumber';
import { useScaledBasis } from '@/lib/useScaledBasis';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

import { formatMeasure, formatProgress } from './seasonFormat';
import { badgeFraction, badgeMeasure, repeatableBadges, type Badge } from './seasonsApi';

/** One badge: earned (a tick and how often) or not yet (how to earn it and the progress so far). */
export function BadgeTile({ badge }: { badge: Badge }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const s = t.seasons;
  const basis = useScaledBasis(150);
  const measure = badgeMeasure[badge.id];
  const name = s.badgeNames[badge.id];
  const how = s.badgeHow[badge.id](formatMeasure(measure, badge.goal, t));
  const repeat = repeatableBadges.has(badge.id) && badge.times > 1;
  const state = badge.earned
    ? repeat
      ? s.earnedTimes(groupThousands(badge.times))
      : s.earned
    : s.notYet;
  const showBar = !badge.earned && measure !== 'count';
  const fraction = badgeFraction(badge);

  return (
    <Card
      style={[styles.tile, basis, badge.earned && styles.earned]}
      accessible
      accessibilityLabel={s.badgeRow(name, state, how)}
    >
      <View style={styles.titleRow}>
        <Icon
          name={
            badge.earned
              ? { ios: 'rosette', android: 'military_tech' }
              : { ios: 'lock', android: 'lock' }
          }
          size={24}
          tintColor={badge.earned ? colors.secondary : colors.textMuted}
        />
        <AppText variant="bodyStrong" style={styles.name}>
          {name}
        </AppText>
      </View>
      <AppText variant="labelStrong">{state}</AppText>
      <AppText variant="caption">{how}</AppText>
      {showBar ? (
        <>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${String(fraction * 100)}%` }]} />
          </View>
          <AppText variant="caption">
            {formatProgress(measure, badge.progress, badge.goal, t)}
          </AppText>
        </>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    tile: { flexGrow: 1, gap: spacing.xs },
    // An outline, not only the icon colour, marks an earned badge.
    earned: { borderColor: colors.secondary, borderWidth: 1.5 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    name: { flexShrink: 1 },
    track: {
      height: spacing.sm,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderStrong,
      overflow: 'hidden',
      marginTop: spacing.xs,
    },
    fill: { height: '100%', backgroundColor: colors.accent, borderRadius: radius.full },
  }),
);
