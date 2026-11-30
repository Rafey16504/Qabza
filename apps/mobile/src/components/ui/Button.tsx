import { useTheme } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { errorColor } from './FormError';

type ButtonVariant = 'primary' | 'secondary' | 'destructive';
/** 'large' is for controls used while moving (recording): taller target, bigger label. */
type ButtonSize = 'regular' | 'large';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  busy?: boolean;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  disabled = false,
  busy = false,
  accessibilityHint,
}: ButtonProps) {
  const { colors, dark } = useTheme();
  const filled = variant !== 'secondary';
  // Light mode darkens the default blue so white label text clears 4.5:1; the real palette comes in step 16.
  const primary = dark ? colors.primary : '#0A5FC2';
  const tint = variant === 'destructive' ? errorColor(dark) : primary;
  const textColor = filled ? (dark ? '#000000' : '#FFFFFF') : tint;
  const inactive = disabled || busy;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === 'large' && styles.large,
        filled ? { backgroundColor: tint } : { borderColor: tint, borderWidth: 1.5 },
        (pressed || inactive) && styles.dimmed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.label, size === 'large' && styles.largeLabel, { color: textColor }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { minHeight: 72, borderRadius: 20 },
  dimmed: { opacity: 0.6 },
  label: { fontSize: 17, fontWeight: '600' },
  largeLabel: { fontSize: 22, fontWeight: '700' },
});
