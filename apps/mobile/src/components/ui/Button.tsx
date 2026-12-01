import { ActivityIndicator, StyleSheet } from 'react-native';

import { colors, radius, spacing, touch } from '@/theme';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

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

const variants = {
  primary: { backgroundColor: colors.accent, borderColor: colors.accent, text: colors.onAccent },
  secondary: {
    backgroundColor: 'transparent',
    borderColor: colors.borderStrong,
    text: colors.text,
  },
  destructive: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
    text: colors.onDanger,
  },
} as const;

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  disabled = false,
  busy = false,
  accessibilityHint,
}: ButtonProps) {
  const { text, ...surface } = variants[variant];
  const inactive = disabled || busy;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={[styles.base, size === 'large' && styles.large, surface]}
    >
      {busy ? (
        <ActivityIndicator color={text} />
      ) : (
        <AppText
          variant={size === 'large' ? 'buttonLarge' : 'button'}
          style={[styles.label, { color: text }]}
        >
          {label}
        </AppText>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touch.regular,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { minHeight: touch.moving, borderRadius: radius.xl },
  label: { textAlign: 'center' },
});
