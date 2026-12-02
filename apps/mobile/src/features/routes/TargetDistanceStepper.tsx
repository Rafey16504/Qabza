import { routeMaxLengthM } from '@qabza/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { formatDistance } from '@/features/activity/format';
import { useStrings } from '@/i18n';
import { spacing } from '@/theme';

import { autoLoopConfig } from './routesConfig';

interface TargetDistanceStepperProps {
  targetM: number;
  onLess: () => void;
  onMore: () => void;
}

/** Less · the loop's target distance · More (the step depends on the activity type). */
export function TargetDistanceStepper({ targetM, onLess, onMore }: TargetDistanceStepperProps) {
  const t = useStrings();
  const distance = formatDistance(targetM, t.units);
  return (
    <View style={styles.row}>
      <View style={styles.button}>
        <Button
          label={t.routes.auto.less}
          variant="secondary"
          disabled={targetM <= autoLoopConfig.minTargetM}
          onPress={onLess}
        />
      </View>
      <View
        style={styles.value}
        accessible
        accessibilityLabel={`${t.routes.auto.target}: ${distance.spoken}`}
        accessibilityLiveRegion="polite"
      >
        <AppText variant="overline">{t.routes.auto.target}</AppText>
        <View style={styles.valueRow}>
          <AppText variant="metric">{distance.value}</AppText>
          <AppText variant="metricUnit">{distance.unit}</AppText>
        </View>
      </View>
      <View style={styles.button}>
        <Button
          label={t.routes.auto.more}
          variant="secondary"
          disabled={targetM >= routeMaxLengthM}
          onPress={onMore}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  button: { flexGrow: 1, flexBasis: 0 },
  value: { alignItems: 'center' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs },
});
