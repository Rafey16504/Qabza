import type { SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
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

/** Undo / redo / clear for the route being drawn: icon and word, each at least the touch minimum. */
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
  const tint = enabled ? colors.text : colors.textMuted;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={[styles.button, !enabled && styles.disabled]}
    >
      <Icon name={icon} size={20} tintColor={tint} />
      <AppText variant="button" style={{ color: tint }}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: touch.min,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
    },
    disabled: { borderColor: colors.border, opacity: 0.6 },
  }),
);
