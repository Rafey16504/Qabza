import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, radius, spacing } from '@/theme';

/** How far the panel's rounded top overlaps the map above it (the map pads its camera by this much). */
export const mapPanelOverlapPt = 24;

interface MapPanelProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * The control panel under a full-screen map (recorder, routes): a surface with rounded top corners that overlaps the
 * map's bottom edge and keeps its content clear of the home indicator.
 */
export function MapPanel({ children, style }: MapPanelProps) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      style={[styles.panel, { paddingBottom: Math.max(bottom, spacing.lg) + spacing.md }, style]}
    >
      {children}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    panel: {
      gap: spacing.lg,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopStartRadius: radius.xl + spacing.xs,
      borderTopEndRadius: radius.xl + spacing.xs,
      borderCurve: 'continuous',
      marginTop: -mapPanelOverlapPt,
      boxShadow: colors.shadow,
    },
  }),
);
