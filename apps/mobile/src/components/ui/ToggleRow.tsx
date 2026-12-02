import { StyleSheet, Switch, View } from 'react-native';

import { makeStyles, spacing, touch, useTheme } from '@/theme';

import { AppText } from './AppText';

interface ToggleRowProps {
  label: string;
  body: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

/** One on/off setting: label and explanation, the system switch (its own haptic on iOS). */
export function ToggleRow({ label, body, value, onChange, disabled = false }: ToggleRowProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="label">{body}</AppText>
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={body}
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
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch.min },
    text: { flex: 1, gap: spacing.xxs },
  }),
);
