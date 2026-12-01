import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useWindowDimensions } from 'react-native';

interface IconProps {
  name: SymbolViewProps['name'];
  size: number;
  tintColor: string;
}

/**
 * An SF Symbol (iOS) or Material Symbol (Android) at a fixed size. On Android expo-symbols draws the glyph as font
 * text that grows with the system font size inside a box that doesn't, so large text clipped it; the glyph size is
 * divided by the font scale there and the box keeps the full size. Decorative: the control around it is labelled.
 */
export function Icon({ name, size, tintColor }: IconProps) {
  const { fontScale } = useWindowDimensions();
  const glyph = process.env.EXPO_OS === 'android' ? size / fontScale : size;
  return (
    <SymbolView
      name={name}
      size={glyph}
      tintColor={tintColor}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    />
  );
}
