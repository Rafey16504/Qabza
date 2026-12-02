import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

/** Me's top-bar way to settings, sign out and account deletion: one tap away, as easy to find as sign-up. */
export function AccountHeaderButton() {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const router = useRouter();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t.account.title}
      accessibilityHint={t.account.headerHint}
      hitSlop={spacing.xs}
      onPress={() => {
        router.push('/profile/account');
      }}
      style={styles.button}
    >
      <Icon name={{ ios: 'gearshape', android: 'settings' }} size={22} tintColor={colors.text} />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    button: {
      width: touch.min,
      height: touch.min,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceRaised,
    },
  }),
);
