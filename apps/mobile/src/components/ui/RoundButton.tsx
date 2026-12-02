import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet } from 'react-native';

import { makeStyles, spacing, useTheme } from '@/theme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

export const roundButtonSizePt = 56;

interface RoundButtonProps {
  icon: SymbolViewProps['name'];
  accessibilityLabel: string;
  accessibilityHint?: string;
  /** A toggle that's on (e.g. following the player): announced as selected, the icon in the accent colour. */
  active?: boolean;
  onPress: () => void;
}

/** A round icon button floating over the map (recenter, close the recorder). */
export function RoundButton({
  icon,
  accessibilityLabel,
  accessibilityHint,
  active,
  onPress,
}: RoundButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={active === undefined ? undefined : { selected: active }}
      hitSlop={spacing.sm}
      onPress={onPress}
      style={styles.button}
    >
      <Icon name={icon} size={26} tintColor={active ? colors.accent : colors.text} />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    button: {
      width: roundButtonSizePt,
      height: roundButtonSizePt,
      borderRadius: roundButtonSizePt / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
  }),
);
