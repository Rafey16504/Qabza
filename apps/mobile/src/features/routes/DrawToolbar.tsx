import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

interface DrawToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  canClear: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

/** Undo / redo / clear for the route being drawn: round icon buttons, named for screen readers. */
export function DrawToolbar(props: DrawToolbarProps) {
  const styles = useStyles();
  const t = useStrings();
  return (
    <View style={styles.row}>
      <ToolButton
        label={t.routes.undo}
        icon={{ ios: 'arrow.uturn.backward', android: 'undo' }}
        enabled={props.canUndo}
        onPress={props.onUndo}
      />
      <ToolButton
        label={t.routes.redo}
        icon={{ ios: 'arrow.uturn.forward', android: 'redo' }}
        enabled={props.canRedo}
        onPress={props.onRedo}
      />
      <ToolButton
        label={t.routes.clear}
        icon={{ ios: 'trash', android: 'delete' }}
        enabled={props.canClear}
        onPress={props.onClear}
      />
    </View>
  );
}

interface ToolButtonProps {
  label: string;
  icon: SymbolViewProps['name'];
  enabled: boolean;
  onPress: () => void;
}

function ToolButton({ label, icon, enabled, onPress }: ToolButtonProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={[styles.button, !enabled && styles.disabled]}
    >
      <Icon name={icon} size={22} tintColor={enabled ? colors.text : colors.textMuted} />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: spacing.sm },
    button: {
      width: touch.min + spacing.xs,
      height: touch.min + spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.full,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
    },
    // A dimmer edge and icon; the state is also announced.
    disabled: { borderColor: colors.border },
  }),
);
