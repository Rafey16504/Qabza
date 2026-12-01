import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

interface CardProps extends Omit<ViewProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** A raised surface for grouped content (stats, notices). Callers adjust layout through `style`, not colours. */
export function Card({ style, children, ...props }: CardProps) {
  return (
    <View {...props} style={[styles.card, style]}>
      {children}
    </View>
  );
}

export const cardStyle = {
  gap: spacing.xs,
  padding: spacing.lg,
  borderRadius: radius.lg,
  borderCurve: 'continuous',
  borderWidth: StyleSheet.hairlineWidth,
  backgroundColor: colors.surface,
  borderColor: colors.border,
} as const satisfies ViewStyle;

const styles = StyleSheet.create({ card: cardStyle });
