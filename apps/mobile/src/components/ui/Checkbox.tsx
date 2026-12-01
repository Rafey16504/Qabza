import { Pressable, StyleSheet, View } from 'react-native';

import { makeStyles, radius, spacing, touch } from '@/theme';

import { AppText } from './AppText';

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Controlled checkbox; the whole row is the touch target. Callers start it unchecked for consent. */
export function Checkbox({ label, checked, onChange }: CheckboxProps) {
  const styles = useStyles();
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
      <View style={[styles.box, checked ? styles.boxChecked : styles.boxUnchecked]}>
        {checked ? (
          <AppText variant="bodyStrong" style={styles.tick}>
            ✓
          </AppText>
        ) : null}
      </View>
      <AppText style={styles.label}>{label}</AppText>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch.min + 4 },
    box: {
      width: 26,
      height: 26,
      borderRadius: radius.sm - 2,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxChecked: { borderColor: colors.accent, backgroundColor: colors.accent },
    boxUnchecked: { borderColor: colors.textMuted },
    tick: { color: colors.onAccent, lineHeight: 22 },
    label: { flex: 1 },
  }),
);
