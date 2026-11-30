import { useTheme } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface FormScreenProps {
  title: string;
  intro?: string;
  children: ReactNode;
}

/** Scrollable, keyboard-aware screen with a heading, for short forms. */
export function FormScreen({ title, intro, children }: FormScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {title}
          </Text>
          {intro ? <Text style={[styles.intro, { color: colors.text }]}>{intro}</Text> : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', gap: 20, padding: 24 },
  title: { fontSize: 30, fontWeight: '700' },
  intro: { fontSize: 17, lineHeight: 24, opacity: 0.85 },
});
