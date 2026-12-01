import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useStrings } from '@/i18n';
import { formatArea, formatAreaParts } from '@/lib/formatArea';
import { makeStyles, spacing } from '@/theme';

interface ClaimEstimateHeroProps {
  areaM2: number;
}

// Same cap as the live stats: past this the number would push the controls off small screens.
const heroMaxScale = 1.4;

/**
 * The biggest number while recording: roughly what the trail could claim. Labelled as an estimate every time it's
 * shown (and spoken), because the server decides (loops, contests and zones aren't in it).
 */
export function ClaimEstimateHero({ areaM2 }: ClaimEstimateHeroProps) {
  const styles = useStyles();
  const t = useStrings();
  const area = formatAreaParts(areaM2, t.units);
  return (
    <View
      accessible
      accessibilityLabel={t.record.estimateSpoken(formatArea(areaM2, t.units))}
      style={styles.container}
    >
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
          {`≈ ${area.value}`}
        </AppText>
        <AppText variant="heading" style={styles.unit} maxFontSizeMultiplier={heroMaxScale}>
          {area.unit}
        </AppText>
      </View>
      <AppText variant="label" style={styles.note} maxFontSizeMultiplier={heroMaxScale}>
        {t.record.estimateNote}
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
  }),
);
