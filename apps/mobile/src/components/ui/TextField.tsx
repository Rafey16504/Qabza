import { useTheme } from 'expo-router';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { errorColor, FormError } from './FormError';

interface TextFieldProps extends Omit<TextInputProps, 'style' | 'accessibilityLabel'> {
  label: string;
  error?: string | null;
  hint?: string;
}

/** Text input with a visible label, an optional hint and an announced error. */
export function TextField({ label, error = null, hint, ...inputProps }: TextFieldProps) {
  const { colors, dark } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      {hint ? <Text style={[styles.hint, { color: colors.text }]}>{hint}</Text> : null}
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={dark ? '#9A9A9A' : '#6B6B6B'}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.card,
            borderColor: error ? errorColor(dark) : colors.border,
          },
        ]}
        {...inputProps}
      />
      <FormError message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 14, opacity: 0.75 },
  input: { minHeight: 52, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, fontSize: 17 },
});
