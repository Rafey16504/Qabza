import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { formatArea, formatAreaParts } from '@/lib/formatArea';
import { makeStyles, radius, spacing } from '@/theme';

import type { LiveClaim } from './liveClaim';
import { recorderConfig } from './recorderConfig';

interface ClaimEstimateHeroProps {
  claim: LiveClaim;
  /** The recording is over: a trail still too short to claim says so, instead of how far is left. */
  ended?: boolean;
}

// Same cap as the live stats: past this the number would push the controls off small screens.
const heroMaxScale = 1.4;

/**
 * The biggest number while recording: roughly what the trail could claim. Labelled as an estimate every time it's
 * shown (and spoken), because the server decides (loops, contests and zones aren't in it). Until the trail is long
 * enough to claim anything it counts down the metres left, with a bar, so it never sits on a 0 that looks broken.
 */
export function ClaimEstimateHero({ claim, ended = false }: ClaimEstimateHeroProps) {
  const styles = useStyles();
  const t = useStrings();
  const totalM = recorderConfig.minClaimDistanceM;
  const minM = String(totalM);
  const leftM = ended || claim.startsInM === null ? null : String(claim.startsInM);
  const doneShare = (totalM - (claim.startsInM ?? 0)) / totalM;
  const tooShort = ended && claim.startsInM !== null;
  const area = formatAreaParts(claim.areaM2, t.units);
  const spoken =
    leftM !== null
      ? t.record.claimStartsSpoken(minM, leftM)
      : tooShort
        ? t.record.claimTooShort(minM)
        : t.record.estimateSpoken(formatArea(claim.areaM2, t.units));
  return (
    <View accessible accessibilityLabel={spoken} style={styles.container}>
      <AppText variant="overline" maxFontSizeMultiplier={heroMaxScale}>
        {t.record.claimEstimate}
      </AppText>
      <View style={styles.row}>
        <AppText
          variant="metricLarge"
          numberOfLines={1}
          style={styles.value}
          maxFontSizeMultiplier={heroMaxScale}
        >
          {leftM ?? `≈ ${area.value}`}
        </AppText>
        <AppText variant="heading" style={styles.unit} maxFontSizeMultiplier={heroMaxScale}>
          {leftM !== null ? t.record.claimStartsInUnit : area.unit}
        </AppText>
      </View>
      {leftM !== null && (
        <View style={styles.track}>
          <View style={[styles.fill, { flex: doneShare }]} />
          <View style={{ flex: 1 - doneShare }} />
        </View>
      )}
      <AppText variant="label" style={styles.note} maxFontSizeMultiplier={heroMaxScale}>
        {leftM !== null
          ? t.record.claimStartsAfter(minM)
          : tooShort
            ? t.record.claimTooShort(minM)
            : t.record.estimateNote}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    container: { alignItems: 'center', gap: spacing.xxs },
    row: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
    value: { flexShrink: 1, color: colors.mine },
    // Units keep their case: "m" is metres, "M" would not be.
    unit: { color: colors.textMuted, textTransform: 'none' },
    note: { textAlign: 'center', color: colors.textMuted },
    track: {
      flexDirection: 'row',
      width: '60%',
      height: 8,
      marginBottom: spacing.xs,
      borderRadius: radius.full,
      backgroundColor: colors.borderStrong,
      overflow: 'hidden',
    },
    fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.mine },
  }),
);
