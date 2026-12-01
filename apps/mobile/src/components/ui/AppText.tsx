import { StyleSheet, Text, type TextProps } from 'react-native';

import { useTheme, type TypeVariant } from '@/theme';

interface AppTextProps extends TextProps {
  variant?: TypeVariant;
}

/**
 * Text in one of the theme's named styles. Screens pick a variant instead of setting font sizes. Aligned to the
 * start edge: React Native reads `textAlign: 'left'` as "start" (right in Urdu), while unset text stays physically
 * left even in RTL.
 */
export function AppText({ variant = 'body', style, ...props }: AppTextProps) {
  const { type } = useTheme();
  return <Text {...props} style={[styles.start, type[variant], style]} />;
}

const styles = StyleSheet.create({ start: { textAlign: 'left' } });
