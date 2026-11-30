import { useTheme } from 'expo-router';
import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';

export const errorColor = (dark: boolean) => (dark ? '#FFB4AB' : '#B3261E');

interface FormErrorProps {
  message: string | null;
}

/** Error text that screen readers announce when it appears (live region on Android, announcement on iOS). */
export function FormError({ message }: FormErrorProps) {
  const { dark } = useTheme();

  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (!message) return null;
  return (
    <Text
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[styles.text, { color: errorColor(dark) }]}
    >
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 15, fontWeight: '500' },
});
