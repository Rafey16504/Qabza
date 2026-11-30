import { Stack } from 'expo-router/stack';

// Signed-out stack. Google and Apple sign-in (step 18) add their buttons to sign-in.tsx; no new routes needed.
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerTitle: '' }}>
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="verify" options={{ headerBackTitle: 'Email' }} />
    </Stack>
  );
}
