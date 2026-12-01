import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';
import { Card } from './Card';

interface StatTileProps {
  label: string;
  value: string;
  /** Shown smaller after the value ("/km", "km/h"). */
  unit?: string;
  /** The headline number: bigger value. */
  hero?: boolean;
  style?: StyleProp<ViewStyle>;
  /** What a screen reader says for the value, when it differs from the text (e.g. "loading" for a dash). */
  spokenValue?: string;
}

/**
 * A labelled number. The value wraps instead of shrinking: shrink-to-fit clipped the top of the text on Android,
 * and a truncated total reads as a different number.
 */
export function StatTile({ label, value, unit, hero = false, style, spokenValue }: StatTileProps) {
  const styles = useStyles();
  return (
    <Card
      accessible
      accessibilityLabel={`${label}: ${spokenValue ?? [value, unit].filter(Boolean).join(' ')}`}
      style={style}
    >
      <AppText variant="overline">{label}</AppText>
      <View style={styles.valueRow}>
        <AppText selectable variant="metric" style={hero && styles.hero}>
          {value}
        </AppText>
        {unit ? <AppText variant="metricUnit">{unit}</AppText> : null}
      </View>
    </Card>
  );
}

const useStyles = makeStyles(({ type }) =>
  StyleSheet.create({
    valueRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      columnGap: spacing.xs,
    },
    hero: { fontSize: type.metric.fontSize + 12, lineHeight: type.metric.lineHeight + 12 },
  }),
);
