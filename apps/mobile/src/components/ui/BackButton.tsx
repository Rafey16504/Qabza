import { I18nManager, StyleSheet, View } from 'react-native';

import { BarButton } from './BarButton';

const mirror = I18nManager.isRTL && process.env.EXPO_OS === 'android';

interface BackButtonProps {
  accessibilityLabel: string;
  onPress: () => void;
}

/**
 * Back, for screens that draw their own top bar over a map. The arrow points to the start edge: left in English,
 * right in Urdu. iOS's `chevron.backward` mirrors itself; Android's Material glyph doesn't, so it is flipped here
 * (the one place a directional arrow is allowed; sourceChecks.test.ts).
 */
export function BackButton({ accessibilityLabel, onPress }: BackButtonProps) {
  return (
    <View style={mirror ? styles.mirrored : undefined}>
      <BarButton
        icon={{ ios: 'chevron.backward', android: 'arrow_back' }}
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({ mirrored: { transform: [{ scaleX: -1 }] } });
