import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { MapPanel, mapPanelOverlapPt } from '@/components/ui/MapPanel';
import { TopBar } from '@/components/ui/TopBar';
import { makeStyles, spacing } from '@/theme';

interface PlanningLayoutProps {
  /** The map, given how far its camera must stay below the top bar and above the panel. */
  renderMap: (insets: { top: number; bottom: number }) => ReactNode;
  /** The top bar's row (RouteStatsBar). */
  bar: ReactNode;
  /** A StatusChip hanging under the bar. */
  status?: ReactNode;
  /** Floating over the map's bottom, above the panel (recenter, "New loop"). */
  overMap?: ReactNode;
  children: ReactNode;
}

/** Draw and Build a loop: a full-screen map, the stats bar along the top, the controls in a panel along the bottom. */
export function PlanningLayout({ renderMap, bar, status, overMap, children }: PlanningLayoutProps) {
  const styles = useStyles();
  const [barHeight, setBarHeight] = useState(0);
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.flex}>
        {renderMap({ top: barHeight, bottom: mapPanelOverlapPt })}
        <View
          style={styles.top}
          pointerEvents="box-none"
          onLayout={(event) => {
            setBarHeight(event.nativeEvent.layout.height);
          }}
        >
          <TopBar below={status}>{bar}</TopBar>
        </View>
        {overMap ? (
          <View style={styles.overMap} pointerEvents="box-none">
            {overMap}
          </View>
        ) : null}
      </View>
      <MapPanel>{children}</MapPanel>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    top: { position: 'absolute', top: 0, start: 0, end: 0 },
    // Above the map attribution row (~32 pt) and the panel's overlap.
    overMap: {
      position: 'absolute',
      start: spacing.lg,
      end: spacing.lg,
      bottom: mapPanelOverlapPt + spacing.xxxl,
      gap: spacing.md,
    },
  }),
);
