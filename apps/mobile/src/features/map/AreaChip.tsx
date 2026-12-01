import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { makeStyles, radius, spacing, touch } from '@/theme';

interface AreaChipProps {
  /** Null while loading. */
  areaHeldM2: number | null;
  onPress: () => void;
}

/** The map's glanceable "how much is mine": a swatch of the player's territory look and the area they hold. */
export function AreaChip({ areaHeldM2, onPress }: AreaChipProps) {
  const styles = useStyles();
  const t = useStrings();
  const area = areaHeldM2 === null ? null : formatArea(areaHeldM2, t.units);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={area === null ? t.map.areaChipLoading : t.map.areaChipLabel(area)}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={styles.chip}
    >
      <View accessible={false} style={styles.swatch} />
      <AppText variant="labelStrong" numberOfLines={1} style={styles.text}>
        {area === null ? '–' : t.map.areaChip(area)}
      </AppText>
    </PressableScale>
  );
}

const swatchPt = 14;

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: touch.min,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.full,
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
    // Solid, in the player's colour: the "yours" look on the map (DESIGN.md §2); the words say it too.
    swatch: {
      width: swatchPt,
      height: swatchPt,
      borderRadius: radius.sm / 2,
      backgroundColor: colors.mine,
    },
    text: { flexShrink: 1 },
  }),
);
