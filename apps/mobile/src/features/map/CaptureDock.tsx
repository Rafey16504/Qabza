import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { useStrings } from '@/i18n';
import { useLargeText } from '@/lib/useLargeText';
import { makeStyles, radius, spacing, touch, useTheme } from '@/theme';

interface CaptureDockProps {
  /** An activity is running, paused or waiting to be saved: Start becomes the way back to it. */
  recording: boolean;
  onRoutes: () => void;
  onStart: () => void;
}

/** The bottom of the Capture map: Routes at the start edge, the big Start (or back to recording) at the end. */
export function CaptureDock({ recording, onRoutes, onStart }: CaptureDockProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  // Large text: side by side, Routes would leave Start no room for its word.
  const stacked = useLargeText();
  return (
    <View style={[styles.row, stacked && styles.stacked]} pointerEvents="box-none">
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t.map.routes}
        accessibilityHint={t.map.routesHint}
        onPress={onRoutes}
        style={[styles.pill, styles.routes]}
      >
        <Icon
          name={{ ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route' }}
          size={22}
          tintColor={colors.text}
        />
        <AppText variant="button">{t.map.routes}</AppText>
      </PressableScale>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={recording ? t.map.backToRecording : t.record.start}
        accessibilityHint={recording ? undefined : t.map.startHint}
        onPress={onStart}
        layoutStyle={styles.startSlot}
        style={[styles.pill, styles.start]}
      >
        {recording ? (
          <View accessible={false} style={styles.liveDot} />
        ) : (
          <Icon
            name={{ ios: 'figure.walk', android: 'directions_walk' }}
            size={24}
            tintColor={colors.onAccent}
          />
        )}
        <AppText variant="buttonLarge" numberOfLines={1} style={styles.startText}>
          {recording ? t.map.recordingNow : t.record.start}
        </AppText>
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    stacked: { flexDirection: 'column', alignItems: 'stretch' },
    pill: {
      minHeight: touch.regular + spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.full,
      boxShadow: colors.shadow,
    },
    routes: {
      backgroundColor: colors.overlay,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    // Both the Pressable (the row's child) and its surface shrink, so a long label truncates instead of overflowing.
    startSlot: { flexShrink: 1 },
    // Magenta: the one primary action on the map.
    start: { backgroundColor: colors.accent, flexShrink: 1 },
    startText: { color: colors.onAccent, flexShrink: 1 },
    liveDot: {
      width: spacing.md,
      height: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.onAccent,
    },
  }),
);
