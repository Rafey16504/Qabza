import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { makeStyles, spacing, touch } from '@/theme';

/** The Profile header's way to sign out or delete the account: one tap away, as easy to find as sign-up. */
export function AccountHeaderButton() {
  const styles = useStyles();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Account"
      accessibilityHint="Sign out or delete your account"
      hitSlop={spacing.sm}
      onPress={() => {
        router.push('/profile/account');
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <AppText variant="bodyStrong" style={styles.label}>
        Account
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    button: {
      minHeight: touch.min,
      minWidth: touch.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    pressed: { opacity: 0.5 },
    label: { color: colors.accent },
  }),
);
