import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

interface RecenterButtonProps {
  /** Already following the player: shown filled, and announced as selected. */
  active: boolean;
  onPress: () => void;
}

// Fixed light colours: the button sits on the map, which stays light in both themes until step 15/16.
const surface = '#FFFFFF';
const tint = '#0A5FC2';

export function RecenterButton({ active, onPress }: RecenterButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Centre map on my location"
      accessibilityState={{ selected: active }}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <SymbolView
        name={{
          ios: active ? 'location.fill' : 'location',
          android: active ? 'my_location' : 'location_searching',
        }}
        size={26}
        tintColor={tint}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surface,
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
  },
  pressed: { opacity: 0.7 },
});
