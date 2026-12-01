import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { territoryStyle } from '@/features/map/territoryStyle';
import { formatArea } from '@/lib/formatArea';

import type { Territory } from './territoryApi';

interface TerritoryCardProps {
  territory: Territory;
  onClose: () => void;
}

// Fixed light colours: the card sits on the map, which stays light in both themes until step 15/16.
const surface = '#FFFFFF';
const text = '#1B1B1F';
const muted = '#4A4A55';

/** Who holds a tapped territory and how much they hold in all. */
export function TerritoryCard({ territory, onClose }: TerritoryCardProps) {
  const style = territory.isMine ? territoryStyle.mine : territoryStyle.others;
  const name = territory.isMine ? 'Your territory' : (territory.ownerName ?? 'A new player');
  const area = formatArea(territory.totalAreaM2);
  const holds = territory.isMine ? `You hold ${area} in all` : `Holds ${area} in all`;
  return (
    <View accessibilityLiveRegion="polite" style={styles.card}>
      <View
        accessible={false}
        style={[
          styles.swatch,
          {
            backgroundColor: style.swatchFill,
            borderColor: style.line,
            borderStyle: style.dashed ? 'dashed' : 'solid',
          },
        ]}
      />
      <View accessible accessibilityRole="summary" style={styles.body}>
        <Text numberOfLines={2} style={styles.name}>
          {name}
        </Text>
        <Text style={styles.area}>{holds}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close territory details"
        hitSlop={8}
        onPress={onClose}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
      >
        <SymbolView name={{ ios: 'xmark', android: 'close' }} size={20} tintColor={muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 4,
    borderRadius: 16,
    backgroundColor: surface,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
  },
  swatch: { width: 28, height: 28, borderRadius: 6, borderWidth: 3 },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600', color: text },
  area: { fontSize: 15, color: muted },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
