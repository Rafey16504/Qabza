import { useFonts } from 'expo-font';
import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '@/features/auth/AuthProvider';
import { SessionGate } from '@/features/auth/SessionGate';
import { I18nProvider } from '@/i18n';
import { withTelemetry } from '@/lib/telemetry';
import { fontAssets, useTheme } from '@/theme';

// Root: fonts + language + theme + auth; SessionGate shows the signed-out stack, onboarding or the tabs. The splash
// stays up (SessionGate holds it) until the fonts and the language are in; if a font fails to load, text falls back
// to the system font.
function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  if (!fontsLoaded && !fontError) return null;
  return (
    <I18nProvider>
      <ThemedRoot />
    </I18nProvider>
  );
}

function ThemedRoot() {
  const { scheme, navigationTheme } = useTheme();
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AuthProvider>
        <SessionGate />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default withTelemetry(RootLayout);
