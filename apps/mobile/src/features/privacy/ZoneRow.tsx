import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';

import { formatZoneRadius } from './zoneFormat';

interface ZoneRowProps {
  name: string;
  radiusM: number;
  busy: boolean;
  disabled: boolean;
  onRemove: () => void;
}

export function ZoneRow({ name, radiusM, busy, disabled, onRemove }: ZoneRowProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.text}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {name}
        </Text>
        <Text style={[styles.detail, { color: colors.text }]}>
          {formatZoneRadius(radiusM)} radius
        </Text>
      </View>
      <Button
        label="Remove"
        variant="secondary"
        accessibilityHint={`Removes the privacy zone ${name} after you confirm.`}
        busy={busy}
        disabled={disabled}
        onPress={onRemove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600' },
  detail: { fontSize: 15, opacity: 0.75 },
});
