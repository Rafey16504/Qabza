import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { colors } from '@/theme';

import { AppText } from './AppText';

interface FormErrorProps {
  message: string | null;
}

/** Error text that screen readers announce when it appears (live region on Android, announcement on iOS). */
export function FormError({ message }: FormErrorProps) {
  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (!message) return null;
  return (
    <AppText
      variant="label"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={styles.text}
    >
      {message}
    </AppText>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.danger, fontWeight: '500' },
});
