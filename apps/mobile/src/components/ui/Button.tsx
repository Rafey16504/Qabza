import { ActivityIndicator, StyleSheet } from 'react-native';

import { radius, spacing, touch, useTheme, type Colors } from '@/theme';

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
  /** Spoken instead of the label when the label alone is ambiguous (e.g. one "Dismiss" per row). */
  accessibilityLabel?: string;
}

const variantsFor = (colors: Colors) => ({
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
});

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  disabled = false,
  busy = false,
  accessibilityHint,
  accessibilityLabel,
}: ButtonProps) {
  const { colors } = useTheme();
  const { text, ...surface } = variantsFor(colors)[variant];
  const inactive = disabled || busy;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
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
    // Pills: the round end is part of the Truck Art look (DESIGN.md §5).
    borderRadius: radius.full,
    borderWidth: 1.5,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { minHeight: touch.moving },
  label: { textAlign: 'center' },
});
