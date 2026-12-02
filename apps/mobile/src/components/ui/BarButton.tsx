import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet } from 'react-native';

import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

interface BarButtonProps {
  icon: SymbolViewProps['name'];
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
}

/** A round icon button inside a TopBar (back, close, help). */
export function BarButton({
  icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
}: BarButtonProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={styles.button}
    >
      <Icon name={icon} size={24} tintColor={colors.text} />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    button: {
      width: touch.min,
      height: touch.min,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceRaised,
    },
  }),
);
