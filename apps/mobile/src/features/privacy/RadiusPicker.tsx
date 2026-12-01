import { privacyZoneRadiiM } from '@qabza/shared';
import { useTheme } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatZoneRadius } from './zoneFormat';

interface RadiusPickerProps {
  value: number;
  onChange: (radiusM: number) => void;
}

/** The zone sizes the app offers, as a radio group. */
export function RadiusPicker({ value, onChange }: RadiusPickerProps) {
  const { colors, dark } = useTheme();
  const selectedBg = dark ? colors.primary : '#0A5FC2';
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: colors.text }]}>Size (radius)</Text>
      <View accessibilityRole="radiogroup" style={styles.row}>
        {privacyZoneRadiiM.map((radiusM) => {
          const selected = radiusM === value;
          return (
            <Pressable
              key={radiusM}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => {
                onChange(radiusM);
              }}
              style={({ pressed }) => [
                styles.option,
                {
                  borderColor: selected ? selectedBg : colors.border,
                  backgroundColor: selected ? selectedBg : colors.card,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: selected ? (dark ? '#000000' : '#FFFFFF') : colors.text },
                ]}
              >
                {formatZoneRadius(radiusM)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { fontSize: 16, fontWeight: '600' },
});
