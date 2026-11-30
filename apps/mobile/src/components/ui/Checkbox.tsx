import { useTheme } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Controlled checkbox; the whole row is the touch target. Callers start it unchecked for consent. */
export function Checkbox({ label, checked, onChange }: CheckboxProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => {
        onChange(!checked);
      }}
      style={styles.row}
    >
      <View
        style={[
          styles.box,
          { borderColor: checked ? colors.primary : colors.text },
          checked && { backgroundColor: colors.primary },
        ]}
      >
        {checked ? <Text style={styles.tick}>✓</Text> : null}
      </View>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  label: { flex: 1, fontSize: 16 },
});
