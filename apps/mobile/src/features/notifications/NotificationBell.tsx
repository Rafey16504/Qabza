import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

interface NotificationBellProps {
  /** Null while loading. */
  unread: number | null;
  onPress: () => void;
}

/** The map header's bell: opens the notification list; a count when some are unread (said in words too). */
export function NotificationBell({ unread, onPress }: NotificationBellProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const t = useStrings();
  const count = unread ?? 0;
  const shown = count > 99 ? '99+' : String(count);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? t.notifications.bellUnread(shown) : t.notifications.bell}
      accessibilityHint={t.notifications.bellHint}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={styles.button}
    >
      <Icon name={{ ios: 'bell', android: 'notifications' }} size={22} tintColor={colors.text} />
      {count > 0 && (
        <View accessible={false} style={styles.badge}>
          <AppText variant="labelStrong" style={styles.badgeText}>
            {shown}
          </AppText>
        </View>
      )}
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
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
    // Top end corner of the bell; magenta = "yours" (DESIGN.md), the label says the number too.
    badge: {
      position: 'absolute',
      top: -spacing.xs,
      end: -spacing.xs,
      minWidth: spacing.lg + spacing.xs,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.full,
      alignItems: 'center',
      backgroundColor: colors.accent,
    },
    badgeText: { color: colors.onAccent, textTransform: 'none' },
  }),
);
