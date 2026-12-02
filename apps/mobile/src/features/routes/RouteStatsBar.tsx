import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { BackButton } from '@/components/ui/BackButton';
import { BarButton } from '@/components/ui/BarButton';
import { formatDistance } from '@/features/activity/format';
import { useStrings } from '@/i18n';
import { formatAreaParts } from '@/lib/formatArea';
import { makeStyles, spacing, useTheme } from '@/theme';

interface RouteStatsBarProps {
  distanceM: number;
  /** New + taken land the route would claim now; null before there is an answer. */
  captureM2: number | null;
  /** A newer answer is being worked out (the last one stays shown). */
  captureBusy: boolean;
  onBack: () => void;
  onHelp: () => void;
}

/** The planning screens' top bar row: back, the route's distance and projected capture, help. */
export function RouteStatsBar({
  distanceM,
  captureM2,
  captureBusy,
  onBack,
  onHelp,
}: RouteStatsBarProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = useStrings();
  const distance = formatDistance(distanceM, t.units);
  const capture = formatAreaParts(captureM2 ?? 0, t.units);
  const spokenCapture =
    captureM2 === null ? t.routes.projection.empty : `${capture.value} ${capture.unit}`;
  return (
    <>
      <BackButton accessibilityLabel={t.routes.back} onPress={onBack} />
      <View style={styles.stats}>
        <View
          style={styles.stat}
          accessible
          accessibilityLabel={`${t.routes.distance}: ${distance.spoken}`}
        >
          <AppText variant="overline">{t.routes.distance}</AppText>
          <View style={styles.valueRow}>
            <AppText variant="metric" style={styles.value}>
              {distance.value}
            </AppText>
            <AppText variant="metricUnit">{distance.unit}</AppText>
          </View>
        </View>
        <View
          style={styles.stat}
          accessible
          accessibilityLabel={`${t.routes.capture}: ${spokenCapture}`}
        >
          <View style={styles.labelRow}>
            <AppText variant="overline">{t.routes.capture}</AppText>
            {captureBusy ? <ActivityIndicator size="small" color={colors.textMuted} /> : null}
          </View>
          <View style={styles.valueRow}>
            <AppText variant="metric" style={styles.value}>
              {captureM2 === null ? '–' : capture.value}
            </AppText>
            {captureM2 === null ? null : <AppText variant="metricUnit">{capture.unit}</AppText>}
          </View>
        </View>
      </View>
      <BarButton
        icon={{ ios: 'questionmark.circle', android: 'help' }}
        accessibilityLabel={t.routes.help}
        onPress={onHelp}
      />
    </>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    stats: {
      flex: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-around',
      columnGap: spacing.md,
    },
    stat: { flexShrink: 1 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs },
    value: { fontVariant: ['tabular-nums'] },
  }),
);
