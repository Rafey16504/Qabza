import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { makeStyles, radius, spacing, useTheme } from '@/theme';

/** A small marigold tag ("Loop closed"): icon plus words, so it never relies on colour alone. */
export function RouteBadge({ label }: { label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.badge}>
      <Icon
        name={{ ios: 'arrow.triangle.2.circlepath', android: 'all_inclusive' }}
        size={16}
        tintColor={colors.onSecondary}
      />
      <AppText variant="labelStrong" style={styles.text}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xxs,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: colors.secondaryText,
      backgroundColor: colors.secondary,
    },
    text: { color: colors.onSecondary },
  }),
);
