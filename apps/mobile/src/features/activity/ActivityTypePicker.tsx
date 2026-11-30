import { activityTypeSchema, type ActivityType } from '@qabza/shared';
import { useTheme } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const labels: Record<ActivityType, string> = { walk: 'Walk', run: 'Run', cycle: 'Cycle' };
const icons: Record<ActivityType, SymbolViewProps['name']> = {
  walk: { ios: 'figure.walk', android: 'directions_walk' },
  run: { ios: 'figure.run', android: 'directions_run' },
  cycle: { ios: 'bicycle', android: 'directions_bike' },
};

interface ActivityTypePickerProps {
  value: ActivityType;
  onChange: (type: ActivityType) => void;
}

/** Three large radio buttons: icon plus label, selection shown by fill and border, not colour alone. */
export function ActivityTypePicker({ value, onChange }: ActivityTypePickerProps) {
  const { colors, dark } = useTheme();
  const accent = dark ? colors.primary : '#0A5FC2';
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Activity type" style={styles.row}>
      {activityTypeSchema.options.map((type) => {
        const selected = type === value;
        const tint = selected ? (dark ? '#000000' : '#FFFFFF') : colors.text;
        return (
          <Pressable
            key={type}
            accessibilityRole="radio"
            accessibilityLabel={labels[type]}
            accessibilityState={{ checked: selected }}
            onPress={() => {
              onChange(type);
            }}
            style={({ pressed }) => [
              styles.option,
              { borderColor: selected ? accent : colors.border },
              selected && { backgroundColor: accent },
              pressed && styles.pressed,
            ]}
          >
            <SymbolView name={icons[type]} size={28} tintColor={tint} />
            <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
              {labels[type]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  option: {
    flex: 1,
    minHeight: 72,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  pressed: { opacity: 0.7 },
  label: { fontSize: 17, fontWeight: '600' },
});
