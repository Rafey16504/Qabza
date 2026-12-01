import { StyleSheet } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Icon } from '@/components/ui/Icon';
import { useStrings } from '@/i18n';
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
  const t = useStrings();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t.map.recenter}
      accessibilityState={{ selected: active }}
      hitSlop={spacing.sm}
      onPress={onPress}
      style={styles.button}
    >
      <Icon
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
      boxShadow: colors.shadow,
    },
  }),
);
