import { useRouter, useTheme } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

/** The Profile header's way to sign out or delete the account: one tap away, as easy to find as sign-up. */
export function AccountHeaderButton() {
  const { colors, dark } = useTheme();
  // Same tint as Button: light mode darkens the default blue to clear 4.5:1.
  const tint = dark ? colors.primary : '#0A5FC2';
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Account"
      accessibilityHint="Sign out or delete your account"
      hitSlop={8}
      onPress={() => {
        router.push('/profile/account');
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={[styles.label, { color: tint }]}>Account</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 4 },
  pressed: { opacity: 0.5 },
  label: { fontSize: 17 },
});
