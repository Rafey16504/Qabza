import { StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, spacing, useTheme } from '@/theme';

import { recenterButtonSizePt } from './RecenterButton';

/** Opens Routes (draw, save, follow) from the map; same round floating style as the recenter button. */
export function MapRoutesButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t.map.routes}
      accessibilityHint={t.map.routesHint}
      hitSlop={spacing.sm}
      onPress={onPress}
      style={styles.button}
    >
      <Icon
        name={{ ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route' }}
        size={26}
        tintColor={colors.text}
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
