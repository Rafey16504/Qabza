import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { makeStyles, spacing, touch, useTheme } from '@/theme';

import { setRecordOption, type RecordOptions } from './recordOptions';

interface OptionToggleRowProps {
  option: keyof RecordOptions;
  label: string;
  body: string;
  options: RecordOptions;
}

/** One on/off Record option: label and explanation, the system switch (its own haptic on iOS). */
export function OptionToggleRow({ option, label, body, options }: OptionToggleRowProps) {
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
        value={options[option]}
        onValueChange={(value) => {
          setRecordOption(option, value);
        }}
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
