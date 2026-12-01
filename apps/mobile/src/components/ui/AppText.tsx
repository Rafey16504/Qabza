import { Text, type TextProps } from 'react-native';

import { type, type TypeVariant } from '@/theme';

interface AppTextProps extends TextProps {
  variant?: TypeVariant;
}

/** Text in one of the theme's named styles. Screens pick a variant instead of setting font sizes. */
export function AppText({ variant = 'body', style, ...props }: AppTextProps) {
  return <Text {...props} style={[type[variant], style]} />;
}
