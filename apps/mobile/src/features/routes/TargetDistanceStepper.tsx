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

/** The loop's target distance with Less / More (the step depends on the activity type). */
export function TargetDistanceStepper({ targetM, onLess, onMore }: TargetDistanceStepperProps) {
  const t = useStrings();
  const distance = formatDistance(targetM, t.units);
  return (
    <View style={styles.row}>
      <View
        style={styles.value}
        accessible
        accessibilityLabel={`${t.routes.auto.target}: ${distance.spoken}`}
        accessibilityLiveRegion="polite"
      >
        <AppText variant="overline">{t.routes.auto.target}</AppText>
        <AppText variant="metric">{`${distance.value} ${distance.unit}`}</AppText>
      </View>
      <View style={styles.buttons}>
        <Button
          label={t.routes.auto.less}
          variant="secondary"
          disabled={targetM <= autoLoopConfig.minTargetM}
          onPress={onLess}
        />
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
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  value: { flexShrink: 1 },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
