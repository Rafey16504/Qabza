import { useFonts } from 'expo-font';
import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '@/features/auth/AuthProvider';
import { SessionGate } from '@/features/auth/SessionGate';
import { fontAssets, useTheme } from '@/theme';

// Root: fonts + theme + auth; SessionGate shows the signed-out stack, onboarding or the tabs. The splash stays up
// (SessionGate holds it) until the display font is in; if it fails to load, text falls back to the system font.
export default function RootLayout() {
  const { scheme, navigationTheme } = useTheme();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  if (!fontsLoaded && !fontError) return null;
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AuthProvider>
        <SessionGate />
      </AuthProvider>
    </ThemeProvider>
  );
}
