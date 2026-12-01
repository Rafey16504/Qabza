import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { territoryStyleFor } from '@/features/map/territoryStyle';
import { useStrings } from '@/i18n';
import { formatArea } from '@/lib/formatArea';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import type { Territory } from './territoryApi';

interface TerritoryCardProps {
  territory: Territory;
  onClose: () => void;
}

/** Who holds a tapped territory and how much they hold in all. */
export function TerritoryCard({ territory, onClose }: TerritoryCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const style = territory.isMine
    ? territoryStyleFor(colors).mine
    : territoryStyleFor(colors).others;
  const area = formatArea(territory.totalAreaM2, t.units);
  // Overline says whose it is; the heading is the owner (theirs) or the total (yours).
  const kicker = territory.isMine ? t.territory.yours : t.territory.heldBy;
  const name = territory.isMine ? area : (territory.ownerName ?? t.territory.newPlayer);
  const holds = territory.isMine ? t.territory.heldInAll : t.territory.holds(area);
  return (
    <View accessibilityLiveRegion="polite" style={styles.card}>
      {/* The map's look for this owner: same colour and outline pattern (solid = yours, dashed = others). */}
      <View
        accessible={false}
        style={[
          styles.swatch,
          { borderColor: style.color, borderStyle: style.dashed ? 'dashed' : 'solid' },
        ]}
      >
        <View
          style={[styles.swatchFill, { backgroundColor: style.color, opacity: style.fillOpacity }]}
        />
      </View>
      <View accessible accessibilityRole="summary" style={styles.body}>
        <AppText variant="overline">{kicker}</AppText>
        <AppText variant="heading" numberOfLines={2} style={territory.isMine && styles.area}>
          {name}
        </AppText>
        <AppText variant="label">{holds}</AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.territory.close}
        hitSlop={spacing.sm}
        onPress={onClose}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
      >
        <Icon name={{ ios: 'xmark', android: 'close' }} size={20} tintColor={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingStart: spacing.lg,
      paddingEnd: spacing.xs,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
    swatch: {
      width: 28,
      height: 28,
      borderRadius: radius.sm - 2,
      borderWidth: 3,
      overflow: 'hidden',
    },
    swatchFill: { flex: 1 },
    body: { flex: 1 },
    // Units keep their case ("m²", "ha").
    area: { textTransform: 'none' },
    close: {
      width: touch.min + 4,
      height: touch.min + 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },
  }),
);
