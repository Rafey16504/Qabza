import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, radius, spacing } from '@/theme';

import { OfflineBanner } from './OfflineBanner';

interface TopBarProps {
  /** One row: usually a leading control (picture, back), the middle (segments, stats) and trailing buttons. */
  children: ReactNode;
  /** Something under the row that hangs off the bar's bottom edge (a status chip). */
  below?: ReactNode;
}

/**
 * The rounded card along the top of a main screen: it takes the status bar's space, holds the screen's own controls
 * and casts a soft shadow onto the map or list under it. Screens that use it hide the stack header. While the phone
 * is offline it also holds the offline line.
 */
export function TopBar({ children, below }: TopBarProps) {
  const styles = useStyles();
  const { top } = useSafeAreaInsets();
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={[styles.bar, { paddingTop: top + spacing.sm }]}>
        <View style={styles.row}>{children}</View>
        <OfflineBanner />
      </View>
      {below ? (
        <View style={styles.below} pointerEvents="box-none">
          {below}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    wrap: { zIndex: 1 },
    bar: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
      backgroundColor: colors.surface,
      borderBottomStartRadius: radius.xl + spacing.xs,
      borderBottomEndRadius: radius.xl + spacing.xs,
      borderCurve: 'continuous',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      boxShadow: colors.shadow,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    below: { alignItems: 'center', marginTop: -spacing.xs },
  }),
);
