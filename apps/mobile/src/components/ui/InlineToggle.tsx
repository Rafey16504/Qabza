import { StyleSheet, Switch, View } from 'react-native';

import { makeStyles, spacing, touch, useTheme } from '@/theme';

import { AppText } from './AppText';

interface InlineToggleProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** Said by screen readers after the label (what turning it on does). */
  hint?: string;
  disabled?: boolean;
}

/** A short on/off choice in a control panel: the words, then the system switch. Two fit side by side. */
export function InlineToggle({
  label,
  value,
  onChange,
  hint,
  disabled = false,
}: InlineToggleProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <AppText variant="labelStrong" style={styles.label}>
        {label}
      </AppText>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor={colors.text}
      />
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    row: {
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      minHeight: touch.min,
    },
    label: { flexShrink: 1 },
  }),
);
