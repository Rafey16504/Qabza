import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { territoryStyleFor } from '@/features/map/territoryStyle';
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
  const style = territory.isMine
    ? territoryStyleFor(colors).mine
    : territoryStyleFor(colors).others;
  const name = territory.isMine ? 'Your territory' : (territory.ownerName ?? 'A new player');
  const area = formatArea(territory.totalAreaM2);
  const holds = territory.isMine ? `You hold ${area} in all` : `Holds ${area} in all`;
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
        <AppText variant="bodyStrong" numberOfLines={2}>
          {name}
        </AppText>
        <AppText variant="label">{holds}</AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close territory details"
        hitSlop={spacing.sm}
        onPress={onClose}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
      >
        <SymbolView
          name={{ ios: 'xmark', android: 'close' }}
          size={20}
          tintColor={colors.textMuted}
        />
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
      paddingLeft: spacing.lg,
      paddingRight: spacing.xs,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
    },
    swatch: {
      width: 28,
      height: 28,
      borderRadius: radius.sm - 2,
      borderWidth: 3,
      overflow: 'hidden',
    },
    swatchFill: { flex: 1 },
    body: { flex: 1, gap: spacing.xxs },
    close: {
      width: touch.min + 4,
      height: touch.min + 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },
  }),
);
