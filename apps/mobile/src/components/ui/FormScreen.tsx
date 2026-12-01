import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';

interface FormScreenProps {
  title: string;
  intro?: string;
  /** Shown above the title (e.g. the wordmark on sign-in). */
  header?: ReactNode;
  children: ReactNode;
}

/** Scrollable, keyboard-aware screen with a heading, for short forms. */
export function FormScreen({ title, intro, header, children }: FormScreenProps) {
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {header}
          <AppText variant="display" accessibilityRole="header">
            {title}
          </AppText>
          {intro ? <AppText style={styles.intro}>{intro}</AppText> : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.background },
    content: { flexGrow: 1, justifyContent: 'center', gap: spacing.xl, padding: spacing.xl },
    intro: { color: colors.textMuted },
  }),
);
