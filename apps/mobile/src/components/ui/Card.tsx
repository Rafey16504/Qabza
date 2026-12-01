import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { makeStyles, radius, spacing, type Colors } from '@/theme';

interface CardProps extends Omit<ViewProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** A raised surface for grouped content (stats, notices). Callers adjust layout through `style`, not colours. */
export function Card({ style, children, ...props }: CardProps) {
  const styles = useStyles();
  return (
    <View {...props} style={[styles.card, style]}>
      {children}
    </View>
  );
}

/** The card look for a non-Card view (a pressable row): spread it into a `makeStyles` style. */
export const cardStyle = (colors: Colors) =>
  ({
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: colors.surface,
    borderColor: colors.border,
  }) as const satisfies ViewStyle;

const useStyles = makeStyles(({ colors }) => StyleSheet.create({ card: cardStyle(colors) }));
