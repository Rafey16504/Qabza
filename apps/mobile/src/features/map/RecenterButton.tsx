import { SymbolView } from 'expo-symbols';
import { StyleSheet } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { makeStyles, spacing, useTheme } from '@/theme';

interface RecenterButtonProps {
  /** Already following the player: shown filled, and announced as selected. */
  active: boolean;
  onPress: () => void;
}

export const recenterButtonSizePt = 56;

export function RecenterButton({ active, onPress }: RecenterButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Centre map on my location"
      accessibilityState={{ selected: active }}
      hitSlop={spacing.sm}
      onPress={onPress}
      style={styles.button}
    >
      <SymbolView
        name={{
          ios: active ? 'location.fill' : 'location',
          android: active ? 'my_location' : 'location_searching',
        }}
        size={26}
        tintColor={active ? colors.accent : colors.text}
      />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    button: {
      width: recenterButtonSizePt,
      height: recenterButtonSizePt,
      borderRadius: recenterButtonSizePt / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
    },
  }),
);
