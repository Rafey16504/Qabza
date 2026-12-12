import { useFonts } from 'expo-font';
import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { UpdateGate } from '@/features/app-update/UpdateGate';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { SessionGate } from '@/features/auth/SessionGate';
import { CrashBoundary } from '@/features/crash/CrashBoundary';
import { installCrashHandler } from '@/features/crash/crashState';
import { I18nProvider } from '@/i18n';
import { reportCrash, withTelemetry } from '@/lib/telemetry';
import { fontAssets, useTheme } from '@/theme';

// Root: fonts + language + theme + the update gate (an out-of-date build sees only "Update Qabza") + auth;
// SessionGate shows the signed-out stack, onboarding or the tabs. The splash stays up (SessionGate holds it) until the
// fonts and the language are in; if a font fails to load, text falls back to the system font. A crash anywhere below
// the language shows the crash screen (Restart) instead of a blank screen.
installCrashHandler(reportCrash);

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  if (!fontsLoaded && !fontError) return null;
  return (
    <I18nProvider>
      <CrashBoundary report={reportCrash}>
        <ThemedRoot />
      </CrashBoundary>
    </I18nProvider>
  );
}

function ThemedRoot() {
  const { scheme, navigationTheme } = useTheme();
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <UpdateGate>
        <AuthProvider>
          <SessionGate />
        </AuthProvider>
      </UpdateGate>
    </ThemeProvider>
  );
}

export default withTelemetry(RootLayout);
