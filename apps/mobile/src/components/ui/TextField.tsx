import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

import { AppText } from './AppText';
import { FormError } from './FormError';

interface TextFieldProps extends Omit<TextInputProps, 'style' | 'accessibilityLabel'> {
  label: string;
  error?: string | null;
  hint?: string;
}

/** Text input with a visible label, an optional hint and an announced error. */
export function TextField({ label, error = null, hint, ...inputProps }: TextFieldProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <AppText variant="labelStrong">{label}</AppText>
      {hint ? <AppText variant="label">{hint}</AppText> : null}
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        style={[styles.input, { borderColor: error ? colors.danger : colors.borderStrong }]}
        {...inputProps}
      />
      <FormError message={error} />
    </View>
  );
}

const useStyles = makeStyles(({ colors, type }) =>
  StyleSheet.create({
    field: { gap: spacing.sm },
    input: {
      ...type.body,
      // Start edge (right in Urdu), like AppText.
      textAlign: 'left',
      minHeight: touch.regular,
      borderWidth: 1.5,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.surface,
    },
  }),
);
